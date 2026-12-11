package ma.ensam.quizflow.activity;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import ma.ensam.quizflow.activity.ActivityEnums.ActivityStatus;
import ma.ensam.quizflow.activity.ActivityEnums.ActivityType;
import ma.ensam.quizflow.activity.ActivityEnums.ChoiceMode;
import ma.ensam.quizflow.activity.ActivityEnums.QuestionKind;

import java.time.Instant;
import java.util.List;

public final class ActivityDtos {

    private ActivityDtos() {
    }

    /**
     * Enregistrement d'une activité. Un brouillon peut être incomplet : seules les tailles
     * maximales sont contrôlées ici ; les règles W2 décident du statut (BROUILLON ou PRETE).
     */
    public record ActivityRequest(
            ActivityType type,  // QUIZ (par défaut) ou SONDAGE
            @Size(max = 200) String title,
            @Size(max = 1000) String description,
            @Size(max = 100) List<@Valid QuestionRequest> questions) {}

    public record QuestionRequest(
            String id,
            @Size(max = 500) String text,
            QuestionKind kind,
            ChoiceMode choiceMode,
            @Size(max = ActivityValidator.MAX_CHOICES) List<@Valid ChoiceRequest> choices,
            @Size(max = 200) String expectedAnswer,
            @Size(max = 1000) String explanation,
            @Size(max = 40) String imageId) {}

    public record ChoiceRequest(String id, @Size(max = 200) String label, boolean correct,
                                @Size(max = 40) String imageId) {}

    public record ChoiceView(String id, int position, String label, boolean correct, String imageId) {}

    public record QuestionView(String id, int position, String text, QuestionKind kind, ChoiceMode choiceMode,
                               List<ChoiceView> choices, String expectedAnswer, String explanation, String imageId) {}

    public record ActivityView(
            String id,
            ActivityType type,
            String title,
            String description,
            ActivityStatus status,
            boolean locked,
            List<String> errors,
            List<QuestionView> questions,
            int questionCount,
            Instant createdAt,
            Instant updatedAt) {}

    public static ActivityView view(Activity a, boolean locked) {
        List<QuestionView> questions = a.getQuestions().stream()
                .map(q -> new QuestionView(q.getId(), q.getPosition(), q.getText(), q.getKind(), q.getChoiceMode(),
                        q.getChoices().stream()
                                .map(c -> new ChoiceView(c.getId(), c.getPosition(), c.getLabel(), c.isCorrect(),
                                        c.getImageId()))
                                .toList(),
                        q.getExpectedAnswer(), q.getExplanation(), q.getImageId()))
                .toList();
        return new ActivityView(a.getId(), a.getType(), a.getTitle(), a.getDescription(), a.getStatus(), locked,
                ActivityValidator.validate(a), questions, questions.size(), a.getCreatedAt(), a.getUpdatedAt());
    }
}
