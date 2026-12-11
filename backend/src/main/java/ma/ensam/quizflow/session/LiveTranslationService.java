package ma.ensam.quizflow.session;

import ma.ensam.quizflow.activity.Activity;
import ma.ensam.quizflow.activity.ActivityEnums.QuestionKind;
import ma.ensam.quizflow.common.ApiException;
import ma.ensam.quizflow.session.SessionDtos.TranslationView;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Public multilingue : la question en cours, ses réponses proposées et ce que le public écrit
 * (questions du public, idées, textes libres, synthèse) traduits dans la langue de chacun.
 * Seuls les textes de la question en cours de la session peuvent être traduits : on ne peut pas se
 * servir de ce service pour traduire n'importe quel texte.
 */
@Service
public class LiveTranslationService {

    private final SessionRepository sessions;
    private final ParticipantRepository participants;
    private final LiveSessionRegistry registry;
    private final ContributionRepository contributions;
    private final AnswerRepository answers;
    private final SessionService sessionService;
    private final TranslationService translator;

    public LiveTranslationService(SessionRepository sessions, ParticipantRepository participants,
                                  LiveSessionRegistry registry, ContributionRepository contributions,
                                  AnswerRepository answers, SessionService sessionService,
                                  TranslationService translator) {
        this.sessions = sessions;
        this.participants = participants;
        this.registry = registry;
        this.contributions = contributions;
        this.answers = answers;
        this.sessionService = sessionService;
        this.translator = translator;
    }

    /** Téléphone d'un participant : ce qu'il voit (sans contributions masquées ni idées regroupées). */
    public TranslationView forParticipant(String code, String token, String lang) {
        if (token == null || token.isBlank()) {
            throw ApiException.unauthorized("INVALID_TOKEN", "Jeton du participant manquant");
        }
        Participant me = participants.findByTokenHash(Tokens.sha256(token))
                .orElseThrow(() -> ApiException.unauthorized("INVALID_TOKEN", "Jeton du participant invalide"));
        Session session = sessions.findById(me.getSessionId())
                .filter(s -> s.getCode().equals(code))
                .orElseThrow(() -> ApiException.unauthorized("INVALID_TOKEN", "Jeton invalide pour cette session"));
        return build(session, lang, false);
    }

    /** Écran de l'animateur : tout ce qu'il voit, textes libres compris. */
    public TranslationView forTeacher(Long teacherId, UUID sessionId, String lang) {
        Session session = sessions.findById(sessionId)
                .filter(s -> s.getTeacherId().equals(teacherId))
                .orElseThrow(() -> ApiException.notFound("SESSION_NOT_FOUND", "Session introuvable"));
        return build(session, lang, true);
    }

    private TranslationView build(Session session, String lang, boolean teacher) {
        String language = ExplanationService.language(lang);
        if (session.getState() != SessionState.QUESTION_OUVERTE && session.getState() != SessionState.QUESTION_FERMEE) {
            return TranslationView.none(language);
        }
        Activity.Question question = registry.get(session).questionAt(session.getCurrentQuestionIndex());
        List<String> sources = new ArrayList<>();
        sources.add(question.getText());

        List<Activity.Choice> choices = question.getKind().usesChoices() ? question.getChoices() : List.of();
        choices.forEach(c -> sources.add(c.getLabel()));

        List<Contribution> ideas = question.getKind().isContribution()
                ? contributions.findBySessionIdAndQuestionId(session.getId(), question.getId()).stream()
                        .filter(c -> teacher || c.isActive()).toList()
                : List.of();
        ideas.forEach(c -> sources.add(c.getText()));

        List<String> texts = teacher && question.getKind() == QuestionKind.TEXTE
                ? QuestionAggregates.texts(answers.findBySessionIdAndQuestionId(session.getId(), question.getId()))
                : List.of();
        sources.addAll(texts);

        String synthesis = sessionService.synthesisOf(session.getId(), question);
        if (synthesis != null) {
            sources.add(synthesis);
        }

        Map<String, String> tr = translator.translate(sources, language);
        Map<String, String> choiceMap = new LinkedHashMap<>();
        choices.forEach(c -> choiceMap.put(c.getId(), tr.getOrDefault(c.getLabel(), c.getLabel())));
        Map<String, String> ideaMap = new LinkedHashMap<>();
        ideas.forEach(c -> ideaMap.put(c.getId().toString(), tr.getOrDefault(c.getText(), c.getText())));
        Map<String, String> textMap = new LinkedHashMap<>();
        texts.forEach(t -> textMap.put(t, tr.getOrDefault(t, t)));
        return new TranslationView(question.getId(), language, tr.getOrDefault(question.getText(), question.getText()),
                choiceMap, ideaMap, textMap, synthesis == null ? null : tr.getOrDefault(synthesis, synthesis));
    }
}
