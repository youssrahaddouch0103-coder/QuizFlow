package ma.ensam.quizflow.session;

import ma.ensam.quizflow.session.Answer.Verdict;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Correction simple d'une réponse courte, sans IA (calculs purs, faciles à tester).
 * <ul>
 *   <li>avant l'IA : une réponse identique à la réponse attendue (casse, accents et ponctuation ignorés)
 *       est JUSTE sans dépenser d'appel au LLM ;</li>
 *   <li>à la place de l'IA, si le service IA est indisponible : ressemblance des mots et petites fautes de frappe.</li>
 * </ul>
 */
public final class ShortAnswerMatcher {

    /** Mots trop courants pour compter dans la comparaison. */
    private static final Set<String> STOP_WORDS = Set.of(
            "le", "la", "les", "l", "un", "une", "des", "de", "du", "d", "et", "ou", "a", "au", "aux", "en",
            "the", "an", "of", "and", "or", "to", "in", "is", "est", "c", "ce", "qu", "que");

    private ShortAnswerMatcher() {
    }

    /** Minuscules, sans accents ni ponctuation, espaces réduits. */
    public static String normalize(String text) {
        if (text == null) {
            return "";
        }
        String noAccents = Normalizer.normalize(text, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        return noAccents.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+", " ").trim();
    }

    /** Réponse identique à la réponse attendue (après normalisation) : juste sans avoir besoin de l'IA. */
    public static boolean exactMatch(String expected, String given) {
        String e = normalize(expected);
        return !e.isEmpty() && e.equals(normalize(given));
    }

    /** Correction de secours, sans IA. */
    public static Verdict verdict(String expected, String given) {
        String e = normalize(expected);
        String g = normalize(given);
        if (e.isEmpty() || g.isEmpty()) {
            return Verdict.FAUX;
        }
        if (e.equals(g) || similarity(e, g) >= 0.85) {
            return Verdict.JUSTE;  // identique, ou une petite faute de frappe
        }
        Set<String> expectedWords = words(e);
        Set<String> givenWords = words(g);
        if (expectedWords.isEmpty()) {
            return Verdict.FAUX;
        }
        long found = expectedWords.stream()
                .filter(w -> givenWords.stream().anyMatch(x -> x.equals(w) || similarity(x, w) >= 0.8))
                .count();
        double coverage = (double) found / expectedWords.size();
        if (coverage == 1.0) {
            return Verdict.JUSTE;
        }
        return coverage >= 0.5 ? Verdict.PARTIEL : Verdict.FAUX;
    }

    private static Set<String> words(String normalized) {
        return Arrays.stream(normalized.split(" "))
                .filter(w -> !w.isEmpty() && !STOP_WORDS.contains(w))
                .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    /** 1 - distance d'édition / longueur : 1 = identique. */
    static double similarity(String a, String b) {
        int max = Math.max(a.length(), b.length());
        return max == 0 ? 1.0 : 1.0 - (double) levenshtein(a, b) / max;
    }

    private static int levenshtein(String a, String b) {
        int[] previous = new int[b.length() + 1];
        int[] current = new int[b.length() + 1];
        for (int j = 0; j <= b.length(); j++) {
            previous[j] = j;
        }
        for (int i = 1; i <= a.length(); i++) {
            current[0] = i;
            for (int j = 1; j <= b.length(); j++) {
                int cost = a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1;
                current[j] = Math.min(Math.min(current[j - 1] + 1, previous[j] + 1), previous[j - 1] + cost);
            }
            int[] tmp = previous;
            previous = current;
            current = tmp;
        }
        return previous[b.length()];
    }
}
