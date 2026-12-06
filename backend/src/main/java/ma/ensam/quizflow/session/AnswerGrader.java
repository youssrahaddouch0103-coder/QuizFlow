package ma.ensam.quizflow.session;

import jakarta.annotation.PreDestroy;
import ma.ensam.quizflow.activity.Activity;
import ma.ensam.quizflow.ai.AiClient;
import ma.ensam.quizflow.ai.AiDtos.AnswerToGrade;
import ma.ensam.quizflow.ai.AiDtos.Grade;
import ma.ensam.quizflow.ai.AiDtos.GradeRequest;
import ma.ensam.quizflow.ai.AiDtos.GradeResponse;
import ma.ensam.quizflow.realtime.EventPublisher;
import ma.ensam.quizflow.realtime.LiveEvent;
import ma.ensam.quizflow.realtime.LiveEvent.EventType;
import ma.ensam.quizflow.session.Answer.Verdict;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Correction des réponses courtes, quand l'enseignant ferme la question.
 * <ol>
 *   <li>une réponse identique à la réponse attendue est juste tout de suite (sans IA) ;</li>
 *   <li>les autres réponses sont regroupées (les réponses identiques une seule fois) et envoyées
 *       en UN appel au service IA, qui renvoie JUSTE, PARTIEL ou FAUX et un court commentaire ;</li>
 *   <li>si l'IA ne répond pas, une correction simple prend le relais (ressemblance des mots).</li>
 * </ol>
 * La correction se fait en arrière-plan après la fermeture : l'enseignant n'attend pas l'IA.
 */
@Component
public class AnswerGrader {

    private static final Logger log = LoggerFactory.getLogger(AnswerGrader.class);
    /** Réponses différentes envoyées au LLM au maximum pour une question (les autres : correction simple). */
    static final int MAX_AI_ANSWERS = 150;

    private final AnswerRepository answers;
    private final AiClient ai;
    private final EventPublisher events;
    private final LiveStatsBroadcaster statsBroadcaster;
    private final TransactionTemplate tx;
    private final ExecutorService executor = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "short-answer-grading");
        t.setDaemon(true);
        return t;
    });

    public AnswerGrader(AnswerRepository answers, AiClient ai, EventPublisher events,
                        LiveStatsBroadcaster statsBroadcaster, PlatformTransactionManager transactionManager) {
        this.answers = answers;
        this.ai = ai;
        this.events = events;
        this.statsBroadcaster = statsBroadcaster;
        this.tx = new TransactionTemplate(transactionManager);
    }

    /** À appeler pendant la transaction qui ferme la question : la correction démarre après le COMMIT. */
    public void gradeAfterCommit(UUID sessionId, String sessionCode, Activity.Question question) {
        Runnable job = () -> executor.submit(() -> {
            try {
                Integer graded = tx.execute(status -> gradePending(sessionId, question));
                if (graded != null && graded > 0) {
                    statsBroadcaster.requestAfterCommit(sessionId);
                    // Les téléphones relisent leur état pour afficher le verdict.
                    events.publish(sessionCode, LiveEvent.of(EventType.ANSWERS_GRADED, Map.of("questionId", question.getId())));
                }
            } catch (RuntimeException e) {
                log.warn("Correction des réponses courtes impossible (session {}) : {}", sessionId, e.getMessage());
            }
        });
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    job.run();
                }
            });
        } else {
            job.run();
        }
    }

    /** Corrige les réponses de la question qui ne le sont pas encore (dans la transaction courante). */
    public int gradePending(UUID sessionId, Activity.Question question) {
        List<Answer> pending = answers.findBySessionIdAndQuestionId(sessionId, question.getId()).stream()
                .filter(a -> a.getVerdict() == null)
                .toList();
        if (pending.isEmpty()) {
            return 0;
        }
        String expected = question.getExpectedAnswer();
        // Réponses différentes (après normalisation) à faire corriger par l'IA.
        Map<String, List<Answer>> groups = new LinkedHashMap<>();
        for (Answer a : pending) {
            if (ShortAnswerMatcher.exactMatch(expected, a.getTextValue())) {
                a.grade(Verdict.JUSTE, null);
            } else {
                groups.computeIfAbsent(ShortAnswerMatcher.normalize(a.getTextValue()), k -> new ArrayList<>()).add(a);
            }
        }
        Map<String, Grade> grades = groups.isEmpty() ? Map.of() : askAi(question, groups);
        for (Map.Entry<String, List<Answer>> group : groups.entrySet()) {
            Grade g = grades.get(group.getKey());
            Verdict verdict = g == null ? null : parse(g.verdict());
            for (Answer a : group.getValue()) {
                if (verdict != null) {
                    a.grade(verdict, g.feedback());
                } else {
                    a.grade(ShortAnswerMatcher.verdict(expected, a.getTextValue()), null);
                }
            }
        }
        answers.saveAll(pending);
        return pending.size();
    }

    /** Un appel au LLM pour toutes les réponses différentes. Clé du résultat : la réponse normalisée. */
    private Map<String, Grade> askAi(Activity.Question question, Map<String, List<Answer>> groups) {
        List<AnswerToGrade> toGrade = new ArrayList<>();
        Map<String, String> keyById = new HashMap<>();
        int i = 0;
        for (Map.Entry<String, List<Answer>> group : groups.entrySet()) {
            if (i >= MAX_AI_ANSWERS) {
                break;
            }
            String id = "r" + (++i);
            keyById.put(id, group.getKey());
            toGrade.add(new AnswerToGrade(id, group.getValue().get(0).getTextValue()));
        }
        try {
            GradeResponse response = ai.gradeAnswers(new GradeRequest(question.getText(), question.getExpectedAnswer(), toGrade));
            Map<String, Grade> byKey = new HashMap<>();
            if (response != null && response.grades() != null) {
                for (Grade g : response.grades()) {
                    String key = g == null ? null : keyById.get(g.id());
                    if (key != null) {
                        byKey.put(key, g);
                    }
                }
            }
            return byKey;
        } catch (RuntimeException e) {
            log.warn("Service IA indisponible pour corriger les réponses courtes, correction simple : {}", e.getMessage());
            return Map.of();
        }
    }

    private static Verdict parse(String verdict) {
        if (verdict == null) {
            return null;
        }
        try {
            return Verdict.valueOf(verdict.trim().toUpperCase(java.util.Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    @PreDestroy
    void shutdown() {
        executor.shutdownNow();
    }
}
