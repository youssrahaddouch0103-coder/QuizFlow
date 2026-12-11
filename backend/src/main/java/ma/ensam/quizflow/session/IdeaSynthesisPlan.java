package ma.ensam.quizflow.session;

import ma.ensam.quizflow.ai.AiDtos.IdeaGroup;
import ma.ensam.quizflow.ai.AiDtos.SynthesisResponse;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * Contrôle de la réponse de l'IA (calcul pur) : on ne lui fait jamais confiance telle quelle.
 * Un groupe n'est gardé que s'il réunit au moins deux idées connues, pas encore utilisées par
 * un autre groupe, avec un texte non vide. Les textes trop longs sont raccourcis.
 */
public final class IdeaSynthesisPlan {

    public static final int MAX_TEXT = 300;
    public static final int MAX_SUMMARY = 2000;

    /** Une nouvelle proposition et les idées qu'elle remplace. */
    public record Merge(String text, List<String> ideaIds) {}

    private final String summary;
    private final List<Merge> merges;

    private IdeaSynthesisPlan(String summary, List<Merge> merges) {
        this.summary = summary;
        this.merges = merges;
    }

    public String summary() {
        return summary;
    }

    public List<Merge> merges() {
        return merges;
    }

    public static IdeaSynthesisPlan of(SynthesisResponse response, Collection<String> knownIds) {
        Set<String> known = new HashSet<>(knownIds);
        Set<String> used = new HashSet<>();
        List<Merge> merges = new ArrayList<>();
        for (IdeaGroup group : response.groups() == null ? List.<IdeaGroup>of() : response.groups()) {
            if (group == null || group.ideaIds() == null) {
                continue;
            }
            String text = clean(group.text(), MAX_TEXT);
            Set<String> ids = new LinkedHashSet<>();
            for (String id : group.ideaIds()) {
                if (id != null && known.contains(id) && !used.contains(id)) {
                    ids.add(id);
                }
            }
            if (text.isEmpty() || ids.size() < 2) {
                continue;
            }
            used.addAll(ids);
            merges.add(new Merge(text, List.copyOf(ids)));
        }
        return new IdeaSynthesisPlan(clean(response.summary(), MAX_SUMMARY), merges);
    }

    /** Espaces normalisés (sauts de ligne gardés), puis raccourci proprement. */
    static String clean(String text, int max) {
        if (text == null) {
            return "";
        }
        String t = text.replace("\r", "").replaceAll("[ \\t]+", " ").replaceAll("\\n{3,}", "\n\n").strip();
        return t.length() <= max ? t : t.substring(0, max - 1).strip() + "…";
    }
}
