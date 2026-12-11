package ma.ensam.quizflow.session;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/** Résumé de la dernière synthèse des idées, par session et par question (table idea_syntheses). */
@Component
public class IdeaSynthesisStore {

    private final JdbcTemplate jdbc;

    public IdeaSynthesisStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public String summary(UUID sessionId, String questionId) {
        return jdbc.query("SELECT summary FROM idea_syntheses WHERE session_id = ? AND question_id = ?",
                (rs, i) -> rs.getString(1), sessionId, questionId).stream().findFirst().orElse(null);
    }

    /** Résumés de toutes les questions « Idées » d'une session (id de la question → résumé). */
    public Map<String, String> summaries(UUID sessionId) {
        Map<String, String> result = new HashMap<>();
        jdbc.query("SELECT question_id, summary FROM idea_syntheses WHERE session_id = ?",
                (RowCallbackHandler) rs -> result.put(rs.getString(1), rs.getString(2)), sessionId);
        return result;
    }

    /** Une nouvelle synthèse remplace la précédente. */
    public void save(UUID sessionId, String questionId, String summary) {
        jdbc.update("""
                INSERT INTO idea_syntheses (session_id, question_id, summary) VALUES (?, ?, ?)
                ON CONFLICT (session_id, question_id) DO UPDATE SET summary = EXCLUDED.summary, created_at = now()
                """, sessionId, questionId, summary);
    }
}
