package ma.ensam.quizflow.session;

import ma.ensam.quizflow.session.Answer.Verdict;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ShortAnswerMatcherTest {

    @Test
    void sameAnswerIgnoringCaseAccentsAndPunctuationIsExact() {
        assertTrue(ShortAnswerMatcher.exactMatch("Photosynthèse", "  photosynthese ! "));
        assertFalse(ShortAnswerMatcher.exactMatch("Photosynthèse", "respiration"));
        assertFalse(ShortAnswerMatcher.exactMatch("", ""));
    }

    @Test
    void smallTypoIsStillRight() {
        assertEquals(Verdict.JUSTE, ShortAnswerMatcher.verdict("dioxyde de carbone", "dioxide de carbone"));
    }

    @Test
    void allExpectedWordsInALongerAnswerIsRight() {
        assertEquals(Verdict.JUSTE, ShortAnswerMatcher.verdict("dioxyde de carbone", "c'est le dioxyde de carbone"));
    }

    @Test
    void halfOfTheExpectedWordsIsPartial() {
        assertEquals(Verdict.PARTIEL, ShortAnswerMatcher.verdict("eau et lumière", "de l'eau"));
    }

    @Test
    void unrelatedOrEmptyAnswerIsWrong() {
        assertEquals(Verdict.FAUX, ShortAnswerMatcher.verdict("mitochondrie", "noyau"));
        assertEquals(Verdict.FAUX, ShortAnswerMatcher.verdict("mitochondrie", "   "));
    }
}
