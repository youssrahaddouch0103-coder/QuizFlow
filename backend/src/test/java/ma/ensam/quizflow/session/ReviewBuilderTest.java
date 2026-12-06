package ma.ensam.quizflow.session;

import ma.ensam.quizflow.activity.Activity;
import ma.ensam.quizflow.activity.ActivityEnums.ChoiceMode;
import ma.ensam.quizflow.activity.ActivityEnums.QuestionKind;
import ma.ensam.quizflow.session.Answer.Verdict;
import ma.ensam.quizflow.session.SessionDtos.ReviewItem;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class ReviewBuilderTest {

    private final UUID participant = UUID.randomUUID();
    private final UUID session = UUID.randomUUID();

    private Activity.Question choiceQuestion() {
        return new Activity.Question("q1", 1, "Capitale du Maroc ?", QuestionKind.CHOIX, ChoiceMode.UNIQUE,
                new ArrayList<>(List.of(new Activity.Choice("c1", 1, "Rabat", true),
                        new Activity.Choice("c2", 2, "Fès", false))));
    }

    private Activity.Question shortQuestion() {
        Activity.Question q = new Activity.Question("q2", 2, "Gaz rejeté par les plantes ?", QuestionKind.COURTE,
                ChoiceMode.UNIQUE, new ArrayList<>());
        q.setExpectedAnswer("oxygène");
        q.setExplanation("La photosynthèse libère de l'oxygène.");
        return q;
    }

    @Test
    void missedQuestionsComeFirstWithTheCorrectAnswerAndAnExplanation() {
        Answer right = new Answer(participant, session, "q1", true, Set.of("c1"));
        Answer wrong = Answer.text(participant, session, "q2", "azote");
        wrong.grade(Verdict.FAUX, "C'est l'oxygène.");

        List<ReviewItem> items = ReviewBuilder.build(List.of(choiceQuestion(), shortQuestion()),
                Map.of("q1", right, "q2", wrong), Map.of());

        assertThat(items).extracting(ReviewItem::questionId).containsExactly("q2", "q1");
        assertThat(items.get(0).status()).isEqualTo("FAUX");
        assertThat(items.get(0).correctAnswer()).isEqualTo("oxygène");
        assertThat(items.get(0).feedback()).isEqualTo("C'est l'oxygène.");
        assertThat(items.get(0).explanation()).isEqualTo("La photosynthèse libère de l'oxygène.");
        assertThat(items.get(1).myAnswer()).isEqualTo("Rabat");
    }

    @Test
    void unansweredQuestionUsesTheGeneratedExplanation() {
        List<ReviewItem> items = ReviewBuilder.build(List.of(choiceQuestion()), Map.of(),
                Map.of("q1", "Rabat est la capitale administrative."));
        assertThat(items.get(0).status()).isEqualTo("SANS_REPONSE");
        assertThat(items.get(0).explanation()).isEqualTo("Rabat est la capitale administrative.");
    }
}
