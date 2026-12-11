package ma.ensam.quizflow.session;

import ma.ensam.quizflow.activity.Activity;
import ma.ensam.quizflow.activity.ActivityEnums.ActivityType;
import ma.ensam.quizflow.activity.ActivityEnums.ChoiceMode;
import ma.ensam.quizflow.activity.ActivityEnums.QuestionKind;
import ma.ensam.quizflow.common.XlsxWriter.Cell;
import ma.ensam.quizflow.common.XlsxWriter.Sheet;
import ma.ensam.quizflow.common.XlsxWriter.Style;
import ma.ensam.quizflow.session.SessionDtos.ChoiceResult;
import ma.ensam.quizflow.session.SessionDtos.ContributionView;
import ma.ensam.quizflow.session.SessionDtos.GradedAnswer;
import ma.ensam.quizflow.session.SessionDtos.QuestionResult;
import ma.ensam.quizflow.session.SessionDtos.RankItem;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Classeur Excel des résultats d'une session (calculs purs, sans base de données) :
 * <ul>
 *   <li>Résumé : activité, date, participants, réussite moyenne ;</li>
 *   <li>Participants (quiz uniquement) : rang, score et réponse de chacun à chaque question, colorée
 *       en vert, orange ou rouge ;</li>
 *   <li>Questions : nombre de réponses, taux de réussite, bonne réponse et répartition.</li>
 * </ul>
 * Les réponses d'un sondage, les questions du public et les idées restent anonymes : on n'exporte
 * pour elles que les statistiques, jamais qui a répondu quoi.
 */
public final class ResultsWorkbook {

    private ResultsWorkbook() {
    }

    /** Une ligne du classement : pseudo, score et rang (null si la personne n'a pas de résultat). */
    public record Player(java.util.UUID id, String pseudo, Integer score, Integer rank) {}

    public record Input(String title, String code, ActivityType type, Instant date, ZoneId zone, String lang,
                        List<Activity.Question> questions, List<Player> players, List<Answer> answers,
                        List<QuestionResult> results) {}

    public static List<Sheet> build(Input in) {
        Labels l = Labels.of(in.lang());
        boolean quiz = in.type() == ActivityType.QUIZ;
        List<Activity.Question> graded = quiz
                ? in.questions().stream().filter(ResultsWorkbook::isGraded).toList() : List.of();
        List<Sheet> sheets = new ArrayList<>();
        sheets.add(summary(in, l, quiz, graded.size()));
        if (quiz) {
            sheets.add(participants(in, l, graded));
        }
        sheets.add(questions(in, l, quiz));
        sheets.forEach(s -> s.rightToLeft(l.rtl));
        return sheets;
    }

    static boolean isGraded(Activity.Question q) {
        return q.getKind() == QuestionKind.COURTE
                || (q.getKind() == QuestionKind.CHOIX && q.getChoices().stream().anyMatch(Activity.Choice::isCorrect));
    }

    // ---------------------------------------------------------------- feuilles

    private static Sheet summary(Input in, Labels l, boolean quiz, int gradedCount) {
        Sheet s = new Sheet(l.get("summary")).widths(26, 60);
        s.row(Cell.of(in.title() == null ? "" : in.title(), Style.TITLE));
        s.row();
        s.row(Cell.of(l.get("type"), Style.HEADER), Cell.of(l.get(quiz ? "quiz" : "poll")));
        s.row(Cell.of(l.get("code"), Style.HEADER), Cell.of(in.code()));
        if (in.date() != null) {
            s.row(Cell.of(l.get("date"), Style.HEADER), Cell.of(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm")
                    .withZone(in.zone() == null ? ZoneId.of("UTC") : in.zone()).format(in.date())));
        }
        s.row(Cell.of(l.get("participants"), Style.HEADER), Cell.of(in.players().size()));
        s.row(Cell.of(l.get("questions"), Style.HEADER), Cell.of(in.questions().size()));
        if (quiz) {
            List<Double> rates = in.results().stream().map(QuestionResult::successRate).filter(r -> r != null).toList();
            if (!rates.isEmpty()) {
                s.row(Cell.of(l.get("average"), Style.HEADER),
                        Cell.of(rates.stream().mapToDouble(Double::doubleValue).average().orElse(0), Style.PERCENT));
            }
            s.row(Cell.of(l.get("gradedQuestions"), Style.HEADER), Cell.of(gradedCount));
            s.row();
            s.row(Cell.of(l.get("legend"), Style.HEADER), Cell.of(l.get("right"), Style.GOOD));
            s.row(null, Cell.of(l.get("partial"), Style.PARTIAL));
            s.row(null, Cell.of(l.get("wrong"), Style.BAD));
        } else {
            s.row();
            s.row(Cell.of(l.get("anonymous"), Style.WRAP));
        }
        return s;
    }

    private static Sheet participants(Input in, Labels l, List<Activity.Question> graded) {
        Sheet s = new Sheet(l.get("participants")).freeze(1, 2);
        List<Cell> header = new ArrayList<>(List.of(Cell.of(l.get("rank"), Style.HEADER),
                Cell.of(l.get("pseudo"), Style.HEADER),
                Cell.of(l.get("score") + " (/" + graded.size() + ")", Style.HEADER)));
        s.width(0, 8).width(1, 22).width(2, 12);
        for (int i = 0; i < graded.size(); i++) {
            Activity.Question q = graded.get(i);
            header.add(Cell.of("Q" + q.getPosition() + ". " + shorten(q.getText(), 60), Style.HEADER));
            s.width(3 + i, 28);
        }
        s.row(header);

        Map<String, Answer> byKey = in.answers().stream()
                .collect(Collectors.toMap(a -> a.getParticipantId() + "|" + a.getQuestionId(), a -> a, (a, b) -> a));
        List<Player> players = new ArrayList<>(in.players());
        players.sort((a, b) -> {
            int ra = a.rank() == null ? Integer.MAX_VALUE : a.rank();
            int rb = b.rank() == null ? Integer.MAX_VALUE : b.rank();
            return ra != rb ? Integer.compare(ra, rb) : a.pseudo().compareToIgnoreCase(b.pseudo());
        });
        for (Player p : players) {
            List<Cell> row = new ArrayList<>();
            row.add(p.rank() == null ? Cell.of("—") : Cell.of(p.rank()));
            row.add(Cell.of(p.pseudo()));
            row.add(p.score() == null ? Cell.of("—") : Cell.of(p.score()));
            for (Activity.Question q : graded) {
                Answer a = byKey.get(p.id() + "|" + q.getId());
                String status = ReviewBuilder.status(q, a);
                String text = a == null ? l.get("noAnswer") : ReviewBuilder.myAnswer(q, a);
                Style style = switch (status) {
                    case ReviewBuilder.JUSTE -> Style.GOOD;
                    case ReviewBuilder.PARTIEL -> Style.PARTIAL;
                    default -> Style.BAD;
                };
                row.add(Cell.of(text == null || text.isBlank() ? "—" : text, style));
            }
            s.row(row);
        }
        return s;
    }

    private static Sheet questions(Input in, Labels l, boolean quiz) {
        Sheet s = new Sheet(l.get("questions")).freeze(1, 0);
        List<Cell> header = new ArrayList<>(List.of(Cell.of(l.get("number"), Style.HEADER),
                Cell.of(l.get("question"), Style.HEADER), Cell.of(l.get("type"), Style.HEADER),
                Cell.of(l.get("answers"), Style.HEADER)));
        if (quiz) {
            header.add(Cell.of(l.get("success"), Style.HEADER));
            header.add(Cell.of(l.get("correct"), Style.HEADER));
        }
        header.add(Cell.of(l.get("detail"), Style.HEADER));
        s.row(header);
        s.widths(quiz ? new int[]{6, 50, 18, 11, 11, 30, 70} : new int[]{6, 50, 18, 11, 70});

        Map<String, Activity.Question> byId = in.questions().stream()
                .collect(Collectors.toMap(Activity.Question::getId, q -> q, (a, b) -> a));
        for (QuestionResult r : in.results()) {
            QuestionKind kind = r.kind() == null ? QuestionKind.CHOIX : r.kind();
            Activity.Question q = byId.get(r.id());
            List<Cell> row = new ArrayList<>();
            row.add(Cell.of(r.position()));
            row.add(Cell.of(r.text(), Style.WRAP));
            row.add(Cell.of(l.kind(kind, r.choiceMode())));
            row.add(Cell.of(r.answerCount()));
            if (quiz) {
                row.add(r.successRate() == null ? Cell.of("—") : Cell.of(r.successRate(), Style.PERCENT));
                row.add(Cell.of(q == null || !isGraded(q) ? "—" : ReviewBuilder.correctAnswer(q), Style.WRAP));
            }
            row.add(Cell.of(detail(r, kind, l), Style.WRAP));
            s.row(row);
        }
        return s;
    }

    // ---------------------------------------------------------------- détail par type

    static String detail(QuestionResult r, QuestionKind kind, Labels l) {
        return switch (kind) {
            case CHOIX -> {
                List<String> parts = new ArrayList<>();
                List<ChoiceResult> choices = r.choices() == null ? List.of() : r.choices();
                for (int i = 0; i < choices.size(); i++) {
                    ChoiceResult c = choices.get(i);
                    parts.add((char) ('A' + i) + ". " + c.label() + " : " + c.count() + " (" + Math.round(c.percent()) + " %)");
                }
                yield String.join("\n", parts);
            }
            case NUAGE -> list(r.words(), w -> w.text() + " (" + w.count() + ")", ", ", 30);
            case TEXTE -> list(r.texts(), t -> "• " + t, "\n", 100);
            case NOTE -> r.rating() == null || r.rating().average() == null ? ""
                    : l.get("averageRating") + " : " + String.format(Locale.ROOT, "%.1f", r.rating().average()) + " / 5";
            case CLASSEMENT -> {
                List<RankItem> items = r.ranking() == null ? List.of() : r.ranking();
                List<String> parts = new ArrayList<>();
                for (int i = 0; i < items.size(); i++) {
                    RankItem it = items.get(i);
                    parts.add((i + 1) + ". " + it.label() + (it.averagePosition() == null ? ""
                            : " (" + l.get("avgPosition") + " " + String.format(Locale.ROOT, "%.1f", it.averagePosition()) + ")"));
                }
                yield String.join("\n", parts);
            }
            case QR, IDEES -> {
                String items = list(r.contributions() == null ? null
                                : r.contributions().stream().filter(c -> !c.hidden() && c.mergedInto() == null).toList(),
                        (ContributionView c) -> "• " + c.text() + " (" + c.votes() + " " + l.get("votes") + ")"
                                + (c.sourceCount() == null ? "" : " — " + l.get("synthesisOf") + " " + c.sourceCount()),
                        "\n", 100);
                // Intelligence collective : le résumé de l'IA vient en premier.
                yield r.synthesis() == null || r.synthesis().isBlank() ? items
                        : l.get("synthesis") + " : " + r.synthesis() + (items.isEmpty() ? "" : "\n\n" + items);
            }
            case COURTE -> list(r.graded(), (GradedAnswer g) -> g.text() + " ×" + g.count()
                    + (g.verdict() == null ? "" : " → " + l.verdict(g.verdict())), "\n", 100);
        };
    }

    private static <T> String list(List<T> items, java.util.function.Function<T, String> format, String sep, int max) {
        if (items == null || items.isEmpty()) {
            return "";
        }
        String text = items.stream().limit(max).map(format).collect(Collectors.joining(sep));
        return items.size() > max ? text + sep + "…" : text;
    }

    private static String shorten(String text, int max) {
        if (text == null) {
            return "";
        }
        String t = text.replaceAll("\\s+", " ").strip();
        return t.length() <= max ? t : t.substring(0, max - 1) + "…";
    }

    // ---------------------------------------------------------------- libellés (fr, en, ar)

    static final class Labels {
        private final Map<String, String> words;
        final boolean rtl;

        private Labels(Map<String, String> words, boolean rtl) {
            this.words = words;
            this.rtl = rtl;
        }

        static Labels of(String lang) {
            String code = lang == null ? "fr" : lang.toLowerCase(Locale.ROOT);
            if (code.startsWith("en")) {
                return new Labels(EN, false);
            }
            if (code.startsWith("ar")) {
                return new Labels(AR, true);
            }
            return new Labels(FR, false);
        }

        String get(String key) {
            return words.getOrDefault(key, FR.getOrDefault(key, key));
        }

        String verdict(String verdict) {
            return switch (verdict) {
                case "JUSTE" -> get("right");
                case "PARTIEL" -> get("partial");
                case "FAUX" -> get("wrong");
                default -> verdict;
            };
        }

        String kind(QuestionKind kind, ChoiceMode mode) {
            if (kind == QuestionKind.CHOIX) {
                return get(mode == ChoiceMode.MULTIPLE ? "kind.MULTIPLE" : "kind.UNIQUE");
            }
            return get("kind." + kind.name());
        }
    }

    private static final Map<String, String> FR = Map.ofEntries(
            Map.entry("summary", "Résumé"), Map.entry("participants", "Participants"),
            Map.entry("questions", "Questions"), Map.entry("type", "Type"), Map.entry("quiz", "Quiz"),
            Map.entry("poll", "Sondage"), Map.entry("code", "Code"), Map.entry("date", "Date"),
            Map.entry("average", "Réussite moyenne"), Map.entry("gradedQuestions", "Questions notées"),
            Map.entry("legend", "Légende"), Map.entry("right", "Juste"), Map.entry("partial", "Partiel"),
            Map.entry("wrong", "Faux ou sans réponse"),
            Map.entry("anonymous", "Sondage : les réponses sont anonymes, seules les statistiques sont exportées."),
            Map.entry("rank", "Rang"), Map.entry("pseudo", "Pseudo"), Map.entry("score", "Score"),
            Map.entry("noAnswer", "Sans réponse"), Map.entry("number", "N°"), Map.entry("question", "Question"),
            Map.entry("answers", "Réponses"), Map.entry("success", "Réussite"), Map.entry("correct", "Bonne réponse"),
            Map.entry("detail", "Détail"), Map.entry("averageRating", "Moyenne"),
            Map.entry("avgPosition", "position moyenne"), Map.entry("votes", "votes"),
            Map.entry("synthesis", "Synthèse de l'IA"), Map.entry("synthesisOf", "idées regroupées :"),
            Map.entry("kind.UNIQUE", "Choix unique"), Map.entry("kind.MULTIPLE", "Choix multiple"),
            Map.entry("kind.NUAGE", "Nuage de mots"), Map.entry("kind.TEXTE", "Texte libre"),
            Map.entry("kind.NOTE", "Note"), Map.entry("kind.CLASSEMENT", "Classement"),
            Map.entry("kind.QR", "Questions du public"), Map.entry("kind.IDEES", "Idées"),
            Map.entry("kind.COURTE", "Réponse courte"));

    private static final Map<String, String> EN = Map.ofEntries(
            Map.entry("summary", "Summary"), Map.entry("participants", "Participants"),
            Map.entry("questions", "Questions"), Map.entry("type", "Type"), Map.entry("quiz", "Quiz"),
            Map.entry("poll", "Poll"), Map.entry("code", "Code"), Map.entry("date", "Date"),
            Map.entry("average", "Average success"), Map.entry("gradedQuestions", "Graded questions"),
            Map.entry("legend", "Legend"), Map.entry("right", "Correct"), Map.entry("partial", "Partial"),
            Map.entry("wrong", "Wrong or no answer"),
            Map.entry("anonymous", "Poll: answers are anonymous, only statistics are exported."),
            Map.entry("rank", "Rank"), Map.entry("pseudo", "Nickname"), Map.entry("score", "Score"),
            Map.entry("noAnswer", "No answer"), Map.entry("number", "No."), Map.entry("question", "Question"),
            Map.entry("answers", "Answers"), Map.entry("success", "Success"), Map.entry("correct", "Correct answer"),
            Map.entry("detail", "Details"), Map.entry("averageRating", "Average"),
            Map.entry("avgPosition", "average position"), Map.entry("votes", "votes"),
            Map.entry("synthesis", "AI summary"), Map.entry("synthesisOf", "ideas merged:"),
            Map.entry("kind.UNIQUE", "Single choice"), Map.entry("kind.MULTIPLE", "Multiple choice"),
            Map.entry("kind.NUAGE", "Word cloud"), Map.entry("kind.TEXTE", "Open text"),
            Map.entry("kind.NOTE", "Rating"), Map.entry("kind.CLASSEMENT", "Ranking"),
            Map.entry("kind.QR", "Audience Q&A"), Map.entry("kind.IDEES", "Ideas"),
            Map.entry("kind.COURTE", "Short answer"));

    private static final Map<String, String> AR = Map.ofEntries(
            Map.entry("summary", "ملخص"), Map.entry("participants", "المشاركون"),
            Map.entry("questions", "الأسئلة"), Map.entry("type", "النوع"), Map.entry("quiz", "اختبار"),
            Map.entry("poll", "استطلاع"), Map.entry("code", "الرمز"), Map.entry("date", "التاريخ"),
            Map.entry("average", "متوسط النجاح"), Map.entry("gradedQuestions", "الأسئلة المنقطة"),
            Map.entry("legend", "دليل الألوان"), Map.entry("right", "صحيح"), Map.entry("partial", "صحيح جزئيًا"),
            Map.entry("wrong", "خطأ أو بدون إجابة"),
            Map.entry("anonymous", "استطلاع: الإجابات مجهولة الهوية، يتم تصدير الإحصائيات فقط."),
            Map.entry("rank", "الترتيب"), Map.entry("pseudo", "الاسم المستعار"), Map.entry("score", "النقاط"),
            Map.entry("noAnswer", "بدون إجابة"), Map.entry("number", "رقم"), Map.entry("question", "السؤال"),
            Map.entry("answers", "الإجابات"), Map.entry("success", "النجاح"), Map.entry("correct", "الإجابة الصحيحة"),
            Map.entry("detail", "التفاصيل"), Map.entry("averageRating", "المتوسط"),
            Map.entry("avgPosition", "متوسط الترتيب"), Map.entry("votes", "أصوات"),
            Map.entry("synthesis", "خلاصة الذكاء الاصطناعي"), Map.entry("synthesisOf", "أفكار مدمجة:"),
            Map.entry("kind.UNIQUE", "اختيار واحد"), Map.entry("kind.MULTIPLE", "اختيار متعدد"),
            Map.entry("kind.NUAGE", "سحابة كلمات"), Map.entry("kind.TEXTE", "نص حر"),
            Map.entry("kind.NOTE", "تقييم"), Map.entry("kind.CLASSEMENT", "ترتيب"),
            Map.entry("kind.QR", "أسئلة الجمهور"), Map.entry("kind.IDEES", "أفكار"),
            Map.entry("kind.COURTE", "إجابة قصيرة"));
}
