package ma.ensam.quizflow.session;

import ma.ensam.quizflow.activity.Activity;
import ma.ensam.quizflow.activity.ActivityEnums.QuestionKind;
import ma.ensam.quizflow.ai.AiClient;
import ma.ensam.quizflow.ai.AiDtos.IdeaToSynthesize;
import ma.ensam.quizflow.ai.AiDtos.SynthesisRequest;
import ma.ensam.quizflow.ai.AiDtos.SynthesisResponse;
import ma.ensam.quizflow.common.ApiException;
import ma.ensam.quizflow.realtime.EventPublisher;
import ma.ensam.quizflow.realtime.LiveEvent;
import ma.ensam.quizflow.realtime.LiveEvent.EventType;
import ma.ensam.quizflow.session.SessionDtos.LiveStats;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Intelligence collective (question « Idées ») : à la demande de l'enseignant, l'IA regroupe les idées
 * proches en nouvelles propositions et résume l'ensemble. Les idées regroupées laissent la place à la
 * proposition, que les participants peuvent voter ; ils peuvent aussi continuer à proposer des idées,
 * et une nouvelle synthèse les intègre.
 *
 * L'appel à l'IA se fait hors transaction (il peut durer plusieurs secondes) ; on relit ensuite les idées
 * pour ne fusionner que celles qui n'ont pas changé entre-temps.
 */
@Service
public class IdeaSynthesisService {

    /** Au plus 150 idées par synthèse (les plus votées), pour garder un appel au LLM raisonnable. */
    static final int MAX_IDEAS = 150;

    private final SessionRepository sessions;
    private final ContributionRepository contributions;
    private final LiveSessionRegistry registry;
    private final SessionService sessionService;
    private final IdeaSynthesisStore store;
    private final AiClient ai;
    private final EventPublisher events;
    private final TransactionTemplate tx;

    public IdeaSynthesisService(SessionRepository sessions, ContributionRepository contributions,
                                LiveSessionRegistry registry, SessionService sessionService, IdeaSynthesisStore store,
                                AiClient ai, EventPublisher events, PlatformTransactionManager transactionManager) {
        this.sessions = sessions;
        this.contributions = contributions;
        this.registry = registry;
        this.sessionService = sessionService;
        this.store = store;
        this.ai = ai;
        this.events = events;
        this.tx = new TransactionTemplate(transactionManager);
    }

    public LiveStats synthesize(Long teacherId, UUID sessionId, String lang) {
        Session session = sessions.findById(sessionId)
                .filter(s -> s.getTeacherId().equals(teacherId))
                .orElseThrow(() -> ApiException.notFound("SESSION_NOT_FOUND", "Session introuvable"));
        if (session.getState() != SessionState.QUESTION_OUVERTE && session.getState() != SessionState.QUESTION_FERMEE) {
            throw ApiException.invalidState("Aucune question en cours");
        }
        Activity.Question question = registry.get(session).questionAt(session.getCurrentQuestionIndex());
        if (question.getKind() != QuestionKind.IDEES) {
            throw ApiException.badRequest("NOT_IDEAS", "La synthèse est réservée aux questions « Idées »");
        }

        List<Contribution> ideas = contributions.findBySessionIdAndQuestionId(sessionId, question.getId()).stream()
                .filter(Contribution::isActive)
                .sorted(Comparator.comparingInt(Contribution::getVotes).reversed().thenComparing(Contribution::getCreatedAt))
                .limit(MAX_IDEAS)
                .toList();
        if (ideas.size() < 2) {
            throw ApiException.conflict("NOT_ENOUGH_IDEAS", "Il faut au moins deux idées pour faire une synthèse");
        }

        SynthesisResponse response = ai.synthesizeIdeas(new SynthesisRequest(question.getText(),
                ExplanationService.language(lang),
                ideas.stream().map(c -> new IdeaToSynthesize(c.getId().toString(), c.getText(), c.getVotes())).toList()));
        IdeaSynthesisPlan plan = IdeaSynthesisPlan.of(response, ideas.stream().map(c -> c.getId().toString()).toList());

        tx.executeWithoutResult(status -> apply(sessionId, question.getId(), plan));

        LiveStats stats = sessionService.liveStats(session, question);
        events.publishToTeacher(session.getCode(), LiveEvent.of(EventType.ANSWER_STATS, stats));
        events.publish(session.getCode(), LiveEvent.of(EventType.CONTRIBUTIONS,
                sessionService.contributionsUpdate(sessionId, question)));
        return stats;
    }

    private void apply(UUID sessionId, String questionId, IdeaSynthesisPlan plan) {
        Map<String, Contribution> fresh = contributions.findBySessionIdAndQuestionId(sessionId, questionId).stream()
                .collect(Collectors.toMap(c -> c.getId().toString(), Function.identity()));
        for (IdeaSynthesisPlan.Merge merge : plan.merges()) {
            // Idées encore disponibles : ni masquées, ni regroupées pendant l'appel à l'IA.
            List<Contribution> sources = merge.ideaIds().stream().map(fresh::get)
                    .filter(c -> c != null && c.isActive()).toList();
            if (sources.size() < 2) {
                continue;
            }
            Set<UUID> supporters = new HashSet<>();
            sources.forEach(c -> supporters.addAll(c.getVoters()));
            int weight = sources.stream().mapToInt(Contribution::weight).sum();
            Contribution proposal = contributions.save(
                    Contribution.synthesized(sessionId, questionId, merge.text(), weight, supporters));
            sources.forEach(c -> c.setMergedInto(proposal.getId()));
            contributions.saveAll(sources);
        }
        if (!plan.summary().isEmpty()) {
            store.save(sessionId, questionId, plan.summary());
        }
    }
}
