package ma.ensam.quizflow.session;

import ma.ensam.quizflow.ai.AiClient;
import ma.ensam.quizflow.ai.AiDtos.TextToTranslate;
import ma.ensam.quizflow.ai.AiDtos.TranslateRequest;
import ma.ensam.quizflow.ai.AiDtos.TranslateResponse;
import ma.ensam.quizflow.ai.AiDtos.Translation;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Traduction des échanges d'une session, avec cache en base (table text_translations) : un même texte
 * n'est traduit qu'une fois par langue, quel que soit le nombre de participants qui le lisent.
 * Pour une langue donnée, les appels au LLM passent un par un : trente téléphones qui demandent la même
 * nouvelle idée en même temps attendent la même traduction au lieu de la demander trente fois.
 * Si l'IA est indisponible, le texte d'origine est renvoyé (et rien n'est gardé en cache).
 */
@Service
public class TranslationService {

    private static final Logger log = LoggerFactory.getLogger(TranslationService.class);
    static final int BATCH = 60;
    static final int MAX_SOURCE = 2000;

    private final JdbcTemplate jdbc;
    private final AiClient ai;
    private final Map<String, Object> locks = new ConcurrentHashMap<>();

    public TranslationService(JdbcTemplate jdbc, AiClient ai) {
        this.jdbc = jdbc;
        this.ai = ai;
    }

    /** Texte d'origine → traduction (le texte d'origine si la traduction est impossible). */
    public Map<String, String> translate(Collection<String> texts, String lang) {
        String language = ExplanationService.language(lang);
        Set<String> sources = new LinkedHashSet<>();
        for (String t : texts) {
            if (t != null && !t.isBlank() && t.length() <= MAX_SOURCE) {
                sources.add(t);
            }
        }
        Map<String, String> result = new HashMap<>();
        if (sources.isEmpty()) {
            return result;
        }
        Map<String, String> byHash = new HashMap<>();
        sources.forEach(s -> byHash.put(sourceHash(s), s));

        result.putAll(cached(byHash, language));
        if (result.size() < sources.size()) {
            synchronized (locks.computeIfAbsent(language, k -> new Object())) {
                // Un autre appel a peut-être traduit ces textes pendant l'attente.
                result.putAll(cached(byHash, language));
                List<String> missing = sources.stream().filter(s -> !result.containsKey(s)).toList();
                for (int i = 0; i < missing.size(); i += BATCH) {
                    result.putAll(fetch(missing.subList(i, Math.min(missing.size(), i + BATCH)), language));
                }
            }
        }
        sources.forEach(s -> result.putIfAbsent(s, s));
        return result;
    }

    private Map<String, String> cached(Map<String, String> byHash, String language) {
        Map<String, String> found = new HashMap<>();
        List<String> hashes = new ArrayList<>(byHash.keySet());
        for (int i = 0; i < hashes.size(); i += 500) {
            List<String> part = hashes.subList(i, Math.min(hashes.size(), i + 500));
            Object[] args = new Object[part.size() + 1];
            args[0] = language;
            for (int j = 0; j < part.size(); j++) {
                args[j + 1] = part.get(j);
            }
            String marks = String.join(",", part.stream().map(h -> "?").toList());
            jdbc.query("SELECT source_hash, text FROM text_translations WHERE language = ? AND source_hash IN (" + marks + ")",
                    (RowCallbackHandler) rs -> found.put(byHash.get(rs.getString(1).trim()), rs.getString(2)), args);
        }
        return found;
    }

    private Map<String, String> fetch(List<String> batch, String language) {
        Map<String, String> ids = new HashMap<>();
        List<TextToTranslate> items = new ArrayList<>();
        for (int i = 0; i < batch.size(); i++) {
            String id = "t" + (i + 1);
            ids.put(id, batch.get(i));
            items.add(new TextToTranslate(id, batch.get(i)));
        }
        TranslateResponse response;
        try {
            response = ai.translate(new TranslateRequest(language, items));
        } catch (RuntimeException e) {
            // IA indisponible ou réponse illisible : on garde les textes d'origine, sans rien mettre en cache.
            log.warn("Traduction impossible ({}) : textes d'origine gardés", e.getMessage());
            return Map.of();
        }
        if (response == null || response.translations() == null || "mock".equals(response.model())) {
            return Map.of();
        }
        Map<String, String> found = new HashMap<>();
        for (Translation t : response.translations()) {
            String source = ids.get(t.id());
            if (source == null || t.text() == null || t.text().isBlank() || found.containsKey(source)) {
                continue;
            }
            String text = t.text().strip();
            if (text.length() > MAX_SOURCE) {
                continue;
            }
            found.put(source, text);
            jdbc.update("INSERT INTO text_translations (source_hash, language, text) VALUES (?, ?, ?) ON CONFLICT DO NOTHING",
                    sourceHash(source), language, text);
        }
        return found;
    }

    private static String sourceHash(String source) {
        // Les premières démos ont mis en cache des textes factices, y compris des originaux étiquetés en français.
        return Tokens.sha256("translation:v2:" + source);
    }
}
