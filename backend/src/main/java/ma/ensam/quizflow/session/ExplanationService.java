package ma.ensam.quizflow.session;

import ma.ensam.quizflow.activity.Activity;
import ma.ensam.quizflow.ai.AiClient;
import ma.ensam.quizflow.ai.AiDtos.ExplainItem;
import ma.ensam.quizflow.ai.AiDtos.ExplainRequest;
import ma.ensam.quizflow.ai.AiDtos.ExplainResponse;
import ma.ensam.quizflow.ai.AiDtos.Explanation;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

/**
 * Explications de la révision de fin de quiz, quand l'enseignant n'en a pas écrit.
 * Elles sont générées UNE fois par session et par langue (un seul appel au LLM pour toutes les
 * questions ratées), puis gardées en base : trente étudiants qui ouvrent leur révision en même
 * temps attendent le même appel au lieu d'en lancer trente.
 */
@Service
public class ExplanationService {

    private static final Logger log = LoggerFactory.getLogger(ExplanationService.class);
    public static final Set<String> LANGUAGES = Set.of("fr", "en", "ar");

    private final JdbcTemplate jdbc;
    private final AiClient ai;
    private final Map<String, CompletableFuture<Map<String, String>>> inFlight = new ConcurrentHashMap<>();

    public ExplanationService(JdbcTemplate jdbc, AiClient ai) {
        this.jdbc = jdbc;
        this.ai = ai;
    }

    /** Langue prise en charge, français par défaut. */
    public static String language(String lang) {
        String l = lang == null ? "" : lang.trim().toLowerCase(java.util.Locale.ROOT);
        return LANGUAGES.contains(l) ? l : "fr";
    }

    /**
     * Explications des questions données (id de la question → texte). Celles déjà générées viennent de la base ;
     * les autres sont demandées au LLM. Une question peut manquer si l'IA est indisponible.
     */
    public Map<String, String> explanations(UUID sessionId, List<Activity.Question> questions, String lang) {
        String language = language(lang);
        Map<String, String> result = new HashMap<>(cached(sessionId, language));
        List<Activity.Question> missing = questions.stream().filter(q -> !result.containsKey(q.getId())).toList();
        if (missing.isEmpty()) {
            return result;
        }
        String key = sessionId + ":" + language;
        CompletableFuture<Map<String, String>> future = inFlight.computeIfAbsent(key,
                k -> CompletableFuture.supplyAsync(() -> generate(sessionId, missing, language)));
        try {
            result.putAll(future.get(120, TimeUnit.SECONDS));
        } catch (Exception e) {
            log.warn("Explications non générées pour la session {} : {}", sessionId, e.getMessage());
        } finally {
            inFlight.remove(key, future);
        }
        return result;
    }

    private Map<String, String> cached(UUID sessionId, String language) {
        Map<String, String> map = new HashMap<>();
        jdbc.query("select question_id, explanation from question_explanations where session_id = ? and language = ?",
                rs -> {
                    map.put(rs.getString(1), rs.getString(2));
                }, sessionId, language);
        return map;
    }

    private Map<String, String> generate(UUID sessionId, List<Activity.Question> questions, String language) {
        List<ExplainItem> items = questions.stream()
                .map(q -> new ExplainItem(q.getId(), q.getText(), ReviewBuilder.correctAnswer(q)))
                .toList();
        Map<String, String> generated = new HashMap<>();
        try {
            ExplainResponse response = ai.explain(new ExplainRequest(language, items));
            if (response == null || response.explanations() == null) {
                return generated;
            }
            Set<String> asked = questions.stream().map(Activity.Question::getId).collect(java.util.stream.Collectors.toSet());
            for (Explanation e : response.explanations()) {
                if (e == null || e.text() == null || e.text().isBlank() || !asked.contains(e.id())) {
                    continue;
                }
                String text = e.text().length() > 1000 ? e.text().substring(0, 999) + "…" : e.text().trim();
                jdbc.update("insert into question_explanations (session_id, question_id, language, explanation) "
                        + "values (?, ?, ?, ?) on conflict do nothing", sessionId, e.id(), language, text);
                generated.put(e.id(), text);
            }
        } catch (RuntimeException e) {
            log.warn("Service IA indisponible pour les explications : {}", e.getMessage());
        }
        return generated;
    }
}
