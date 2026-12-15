package ma.ensam.quizflow.session;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import ma.ensam.quizflow.common.ApiException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.*;

@Service
public class DecisionService {
    private final SessionRepository sessions;
    private final SessionService results;
    private final SessionDecisionRepository decisions;
    private final ObjectMapper json;
    public DecisionService(SessionRepository sessions, SessionService results,
                           SessionDecisionRepository decisions, ObjectMapper json) {
        this.sessions=sessions; this.results=results; this.decisions=decisions; this.json=json;
    }
    @Transactional(readOnly=true)
    public List<SessionDecision> list(Long owner, UUID id) {
        results.results(owner, id); // ownership AND finished state checked by the existing service
        return decisions.findBySessionIdOrderByConfirmedAtAsc(id);
    }
    @Transactional
    public SessionDecision confirm(Long owner, UUID id, DecisionController.ConfirmRequest req) {
        sessions.findByIdForUpdate(id).filter(s -> s.getTeacherId().equals(owner))
            .orElseThrow(() -> ApiException.notFound("SESSION_NOT_FOUND", "Session introuvable"));
        var view = results.results(owner, id);
        if (view.session().activityType() != ma.ensam.quizflow.activity.ActivityEnums.ActivityType.SONDAGE)
            throw ApiException.badRequest("DECISION_POLL_REQUIRED", "Utilisez un sondage pour décider collectivement");
        if (decisions.existsBySessionIdAndQuestionId(id, req.questionId()))
            throw ApiException.conflict("DECISION_CONFIRMED", "Une décision a déjà été confirmée pour ce vote");
        var q = view.questions().stream().filter(v -> v.id().equals(req.questionId())).findFirst()
            .orElseThrow(() -> ApiException.badRequest("INVALID_VOTE", "Vote introuvable"));
        String label = null; int votes = 0;
        if (q.kind() == ma.ensam.quizflow.activity.ActivityEnums.QuestionKind.CHOIX && q.choices() != null) {
            var choice = q.choices().stream().filter(c -> c.id().equals(req.optionId())).findFirst()
                .orElseThrow(() -> ApiException.badRequest("INVALID_OPTION", "Proposition introuvable"));
            label = choice.label(); votes = (int) choice.count();
        } else if (q.kind() == ma.ensam.quizflow.activity.ActivityEnums.QuestionKind.IDEES && q.contributions() != null) {
            var idea = q.contributions().stream().filter(c -> c.id().equals(req.optionId()) && !c.hidden() && c.mergedInto()==null)
                .findFirst().orElseThrow(() -> ApiException.badRequest("INVALID_OPTION", "Idée introuvable ou masquée"));
            label = idea.text(); votes = idea.votes();
        } else throw ApiException.badRequest("INVALID_VOTE", "Choisissez un vote à choix ou un vote sur les idées");
        if (votes < 1) throw ApiException.conflict("NO_SUPPORT", "Cette proposition n’a reçu aucun vote");
        var saved = new SessionDecision();
        saved.id=UUID.randomUUID(); saved.sessionId=id; saved.questionId=q.id(); saved.optionId=req.optionId();
        saved.optionLabel=label; saved.votes=votes; saved.decision=req.decision().strip();
        saved.action=clean(req.action()); saved.responsible=clean(req.responsible()); saved.dueDate=req.dueDate();
        saved.confirmedAt=Instant.now(); saved.confirmedBy=owner;
        try { saved.votingSnapshot=json.writeValueAsString(q); }
        catch (JsonProcessingException e) { throw new IllegalStateException("Impossible de conserver le vote", e); }
        return decisions.save(saved);
    }
    private static String clean(String value) { return value==null || value.isBlank() ? null : value.strip(); }
}
