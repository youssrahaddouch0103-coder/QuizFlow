package ma.ensam.quizflow.session;

import ma.ensam.quizflow.activity.Activity;
import ma.ensam.quizflow.activity.ActivityEnums.ActivityType;
import ma.ensam.quizflow.activity.ActivityEnums.ChoiceMode;
import ma.ensam.quizflow.activity.ActivityEnums.QuestionKind;
import ma.ensam.quizflow.common.XlsxWriter.Cell;
import ma.ensam.quizflow.common.XlsxWriter.Sheet;
import ma.ensam.quizflow.common.XlsxWriter.Style;
import ma.ensam.quizflow.session.SessionDtos.ChoiceResult;
import ma.ensam.quizflow.session.SessionDtos.QuestionResult;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class ResultsWorkbookTest {

    private final UUID session = UUID.randomUUID();
    private final UUID ali = UUID.randomUUID();
    private final UUID sara = UUID.randomUUID();

    private final Activity.Question capital = new Activity.Question("q1", 1, "Capitale du Maroc ?", QuestionKind.CHOIX,
            ChoiceMode.UNIQUE, new ArrayList<>(List.of(new Activity.Choice("c1", 1, "Rabat", true),
            new Activity.Choice("c2", 2, "Fès", false))));

    private final QuestionResult capitalResult = new QuestionResult("q1", 1, "Capitale du Maroc ?", QuestionKind.CHOIX,
            ChoiceMode.UNIQUE, 1, 1.0, List.of(new ChoiceResult("c1", "Rabat", true, 1, 100, null),
            new ChoiceResult("c2", "Fès", false, 0, 0, null)),
            null, null, null, null, null, null, null, null, null);

    private ResultsWorkbook.Input input(ActivityType type, String lang) {
        List<ResultsWorkbook.Player> players = List.of(new ResultsWorkbook.Player(sara, "Sara", 0, 2),
                new ResultsWorkbook.Player(ali, "Ali", 1, 1));
        List<Answer> answers = List.of(new Answer(ali, session, "q1", true, Set.of("c1")));
        return new ResultsWorkbook.Input("Géographie", "AB12CD", type, Instant.parse("2026-12-11T09:00:00Z"),
                ZoneId.of("UTC"), lang, List.of(capital), players, answers, List.of(capitalResult));
    }

    private static Sheet sheet(List<Sheet> sheets, String name) {
        return sheets.stream().filter(s -> s.name().equals(name)).findFirst().orElseThrow();
    }

    @Test
    void quizExportListsEachParticipantsAnswersInRankOrder() {
        List<Sheet> sheets = ResultsWorkbook.build(input(ActivityType.QUIZ, "fr"));
        assertThat(sheets).extracting(Sheet::name).containsExactly("Résumé", "Participants", "Questions");

        List<List<Cell>> rows = sheet(sheets, "Participants").rows();
        assertThat(rows.get(0)).extracting(Cell::value)
                .containsExactly("Rang", "Pseudo", "Score (/1)", "Q1. Capitale du Maroc ?");
        assertThat(rows.get(1)).extracting(Cell::value).containsExactly(1, "Ali", 1, "Rabat");
        assertThat(rows.get(1).get(3).style()).isEqualTo(Style.GOOD);
        // Sara n'a pas répondu : case rouge.
        assertThat(rows.get(2)).extracting(Cell::value).containsExactly(2, "Sara", 0, "Sans réponse");
        assertThat(rows.get(2).get(3).style()).isEqualTo(Style.BAD);
    }

    @Test
    void pollExportStaysAnonymous() {
        List<Sheet> sheets = ResultsWorkbook.build(input(ActivityType.SONDAGE, "fr"));
        assertThat(sheets).extracting(Sheet::name).containsExactly("Résumé", "Questions");
        String everything = sheets.stream().flatMap(s -> s.rows().stream()).flatMap(List::stream)
                .filter(c -> c != null && c.value() != null).map(c -> String.valueOf(c.value()))
                .reduce("", String::concat);
        assertThat(everything).doesNotContain("Ali").doesNotContain("Sara");
    }

    @Test
    void questionsSheetGivesTheCorrectAnswerAndTheDistribution() {
        List<List<Cell>> rows = sheet(ResultsWorkbook.build(input(ActivityType.QUIZ, "fr")), "Questions").rows();
        assertThat(rows.get(1)).extracting(Cell::value).containsExactly(1, "Capitale du Maroc ?", "Choix unique", 1, 1.0,
                "Rabat", "A. Rabat : 1 (100 %)\nB. Fès : 0 (0 %)");
    }

    @Test
    void columnTitlesFollowTheLanguage() {
        List<Sheet> sheets = ResultsWorkbook.build(input(ActivityType.QUIZ, "ar"));
        assertThat(sheets).extracting(Sheet::name).containsExactly("ملخص", "المشاركون", "الأسئلة");
        assertThat(ResultsWorkbook.build(input(ActivityType.QUIZ, "en"))).extracting(Sheet::name)
                .containsExactly("Summary", "Participants", "Questions");
    }

    @Test
    void exportFileNameHasNoForbiddenCharacters() {
        assertThat(SessionService.exportName("Chap. 3 : a/b \\ c?", "AB12CD"))
                .isEqualTo("QuizFlow - Chap. 3 a b c - AB12CD.xlsx");
        assertThat(SessionService.zoneOf("Not/AZone")).isEqualTo(ZoneId.of("UTC"));
        assertThat(SessionService.zoneOf("Africa/Casablanca")).isEqualTo(ZoneId.of("Africa/Casablanca"));
    }
}
