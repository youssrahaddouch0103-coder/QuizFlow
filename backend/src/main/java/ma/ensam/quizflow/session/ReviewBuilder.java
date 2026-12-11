package ma.ensam.quizflow.session;

import ma.ensam.quizflow.activity.Activity;
import ma.ensam.quizflow.activity.ActivityEnums.QuestionKind;
import ma.ensam.quizflow.session.SessionDtos.ReviewItem;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Révision de fin de quiz d'un étudiant (calculs purs) : pour chaque question notée, sa réponse,
 * la bonne réponse, le résultat et une explication. Les questions ratées viennent en premier.
 */
public final class ReviewBuilder {

    /** Résultat d'une question pour l'étudiant. */
    public static final String JUSTE = "JUSTE";
    public static final String PARTIEL = "PARTIEL";
    public static final String FAUX = "FAUX";
    public static final String SANS_REPONSE = "SANS_REPONSE";

    private ReviewBuilder() {
    }

    /** Bonne réponse lisible : libellés des bons choix, ou réponse attendue. */
    public static String correctAnswer(Activity.Question q) {
        if (q.getKind() == QuestionKind.COURTE) {
            return q.getExpectedAnswer();
        }
        return q.getChoices().stream().filter(Activity.Choice::isCorrect).map(Activity.Choice::getLabel)
                .collect(Collectors.joining(" ; "));
    }

    static String myAnswer(Activity.Question q, Answer a) {
        if (a == null) {
            return null;
        }
        if (q.getKind() == QuestionKind.COURTE) {
            return a.getTextValue();
        }
        return q.getChoices().stream().filter(c -> a.getChoiceIds().contains(c.getId())).map(Activity.Choice::getLabel)
                .collect(Collectors.joining(" ; "));
    }

    static String status(Activity.Question q, Answer a) {
        if (a == null) {
            return SANS_REPONSE;
        }
        if (q.getKind() == QuestionKind.COURTE && a.getVerdict() != null) {
            return a.getVerdict();
        }
        return Boolean.TRUE.equals(a.getCorrect()) ? JUSTE : FAUX;
    }

    /**
     * @param graded       questions notées de l'activité, dans l'ordre
     * @param mine         réponses de l'étudiant, par identifiant de question
     * @param explanations explications générées par l'IA (celles de l'enseignant sont prioritaires)
     */
    public static List<ReviewItem> build(List<Activity.Question> graded, Map<String, Answer> mine,
                                         Map<String, String> explanations) {
        List<ReviewItem> missed = new ArrayList<>();
        List<ReviewItem> right = new ArrayList<>();
        for (Activity.Question q : graded) {
            Answer a = mine.get(q.getId());
            String status = status(q, a);
            String explanation = q.getExplanation() != null && !q.getExplanation().isBlank()
                    ? q.getExplanation() : explanations.get(q.getId());
            ReviewItem item = new ReviewItem(q.getId(), q.getPosition(), q.getText(), q.getKind(), myAnswer(q, a),
                    correctAnswer(q), status, a == null ? null : a.getFeedback(), explanation, q.getImageId());
            (JUSTE.equals(status) ? right : missed).add(item);
        }
        missed.addAll(right);
        return missed;
    }
}
