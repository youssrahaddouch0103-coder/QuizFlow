package ma.ensam.quizflow.ai;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import ma.ensam.quizflow.activity.ActivityEnums.ActivityType;
import ma.ensam.quizflow.activity.ActivityEnums.ChoiceMode;

import java.util.List;

public final class AiDtos {

    private AiDtos() {
    }

    /**
     * Demande de génération de questions à partir d'un extrait de cours ou d'un simple sujet (W7).
     * open : questions ouvertes pour recueillir des idées (brainstorming), sans choix.
     */
    public record GenerateRequest(
            @NotBlank @Size(min = 3, max = 20000, message = "Entre 3 et 20 000 caractères") String text,
            @NotNull ActivityType type,
            @Min(1) @Max(10) int count,
            String language,
            String difficulty,
            Boolean open) {}

    public record GeneratedChoice(String label, boolean correct) {}

    /** Origine d'une question générée depuis un PDF (RAG) : pages citées et extrait justificatif. */
    public record QuestionSource(String documentId, String documentName, List<Integer> pages, String excerpt,
                                 Double score) {}

    public record GeneratedQuestion(String text, ChoiceMode choiceMode, List<GeneratedChoice> choices,
                                    String explanation, QuestionSource source) {}

    public record GenerateResponse(List<GeneratedQuestion> questions, String model) {}

    /** Document PDF de la bibliothèque de l'enseignant. status : PROCESSING, READY ou FAILED ; progress : 0 à 100. */
    public record DocumentView(String id, String filename, String title, long sizeBytes, int pages, int chunks,
                               String status, int progress, String error, String createdAt) {}

    // ---------- Correction des réponses courtes ----------

    /** Une réponse d'étudiant à corriger ; id : identifiant de la réponse. */
    public record AnswerToGrade(String id, String text) {}

    public record GradeRequest(String question, String expected, List<AnswerToGrade> answers) {}

    /** verdict : JUSTE, PARTIEL ou FAUX ; feedback : commentaire court pour l'étudiant. */
    public record Grade(String id, String verdict, String feedback) {}

    public record GradeResponse(List<Grade> grades, String model) {}

    // ---------- Révision de fin de quiz ----------

    /** Une question ratée par au moins un étudiant, à expliquer. */
    public record ExplainItem(String id, String question, String correctAnswer) {}

    public record ExplainRequest(String language, List<ExplainItem> items) {}

    public record Explanation(String id, String text) {}

    public record ExplainResponse(List<Explanation> explanations, String model) {}

    /** Génération à partir d'un document : sans sujet, les questions couvrent tout le document. */
    public record DocumentGenerateRequest(
            @Size(max = 200, message = "200 caractères maximum") String topic,
            @NotNull ActivityType type,
            @Min(1) @Max(10) int count,
            String language,
            String difficulty,
            Boolean open) {}

    // ---------- Intelligence collective : synthèse des idées ----------

    public record IdeaToSynthesize(String id, String text, int votes) {}

    public record SynthesisRequest(String question, String language, List<IdeaToSynthesize> ideas) {}

    /** Groupe d'idées proches : proposition fusionnée (text) et identifiants des idées regroupées. */
    public record IdeaGroup(String text, List<String> ideaIds) {}

    public record SynthesisResponse(String summary, List<IdeaGroup> groups, String model) {}

    // ---------- Public multilingue : traduction des échanges ----------

    public record TextToTranslate(String id, String text) {}

    public record TranslateRequest(String language, List<TextToTranslate> texts) {}

    public record Translation(String id, String text) {}

    public record TranslateResponse(List<Translation> translations, String model) {}

    /** Aide de la page d'accueil : question d'un visiteur. */
    public record HelpRequest(
            @NotBlank @Size(min = 3, max = 300) String question,
            String language) {}

    public record HelpResponse(String answer, boolean found, String model) {}
}
