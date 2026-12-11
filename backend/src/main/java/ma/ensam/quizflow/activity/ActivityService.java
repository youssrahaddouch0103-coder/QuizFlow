package ma.ensam.quizflow.activity;

import ma.ensam.quizflow.activity.ActivityDtos.ActivityRequest;
import ma.ensam.quizflow.activity.ActivityDtos.ActivityView;
import ma.ensam.quizflow.activity.ActivityDtos.ChoiceRequest;
import ma.ensam.quizflow.activity.ActivityDtos.QuestionRequest;
import ma.ensam.quizflow.activity.ActivityEnums.ActivityStatus;
import ma.ensam.quizflow.activity.ActivityEnums.ActivityType;
import ma.ensam.quizflow.activity.ActivityEnums.ChoiceMode;
import ma.ensam.quizflow.activity.ActivityEnums.QuestionKind;
import ma.ensam.quizflow.common.ApiException;
import ma.ensam.quizflow.image.ImageService;
import ma.ensam.quizflow.session.SessionRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Stream;
import java.util.UUID;

/**
 * Règles des activités (P2 §5, diagramme d'états BROUILLON / PRETE / ARCHIVEE).
 * R1 : une activité est verrouillée dès qu'une session non annulée la référence ; elle ne peut
 * alors plus être modifiée ni supprimée (on la duplique pour la faire évoluer).
 */
@Service
public class ActivityService {

    private final ActivityRepository activities;
    private final SessionRepository sessions;
    private final ImageService images;

    public ActivityService(ActivityRepository activities, SessionRepository sessions, ImageService images) {
        this.activities = activities;
        this.sessions = sessions;
        this.images = images;
    }

    public List<ActivityView> list(Long teacherId, ActivityStatus status) {
        List<Activity> list = status == null
                ? activities.findByTeacherIdOrderByUpdatedAtDesc(teacherId)
                : activities.findByTeacherIdAndStatusOrderByUpdatedAtDesc(teacherId, status);
        Set<String> locked = Set.copyOf(sessions.findLockedActivityIds(teacherId));
        return list.stream().map(a -> ActivityDtos.view(a, locked.contains(a.getId()))).toList();
    }

    public ActivityView get(Long teacherId, String id) {
        Activity a = findOwned(teacherId, id);
        return ActivityDtos.view(a, isLocked(id));
    }

    public ActivityView create(Long teacherId, ActivityRequest req) {
        Activity a = new Activity();
        a.setTeacherId(teacherId);
        a.setCreatedAt(Instant.now());
        apply(a, req);
        return ActivityDtos.view(activities.save(a), false);
    }

    public ActivityView update(Long teacherId, String id, ActivityRequest req) {
        Activity a = findOwned(teacherId, id);
        if (a.getStatus() == ActivityStatus.ARCHIVEE) {
            throw ApiException.conflict("ACTIVITY_ARCHIVED", "Restaurez l'activité avant de la modifier");
        }
        ensureNotLocked(id);
        apply(a, req);
        return ActivityDtos.view(activities.save(a), false);
    }

    public void delete(Long teacherId, String id) {
        Activity a = findOwned(teacherId, id);
        ensureNotLocked(id);
        activities.delete(a);
    }

    public ActivityView duplicate(Long teacherId, String id) {
        Activity source = findOwned(teacherId, id);
        Activity copy = new Activity();
        copy.setTeacherId(teacherId);
        copy.setType(source.getType());
        copy.setTitle(source.getTitle() == null ? null : source.getTitle() + " (copie)");
        copy.setDescription(source.getDescription());
        List<Activity.Question> questions = new ArrayList<>();
        for (Activity.Question q : source.getQuestions()) {
            List<Activity.Choice> choices = q.getChoices().stream()
                    .map(c -> {
                        Activity.Choice copyC = new Activity.Choice(newId(), c.getPosition(), c.getLabel(), c.isCorrect());
                        copyC.setImageId(c.getImageId());
                        return copyC;
                    })
                    .toList();
            Activity.Question copyQ = new Activity.Question(newId(), q.getPosition(), q.getText(), q.getKind(),
                    q.getChoiceMode(), new ArrayList<>(choices));
            copyQ.setExpectedAnswer(q.getExpectedAnswer());
            copyQ.setExplanation(q.getExplanation());
            copyQ.setImageId(q.getImageId());
            questions.add(copyQ);
        }
        copy.setQuestions(questions);
        copy.setStatus(computeStatus(copy));
        copy.setCreatedAt(Instant.now());
        copy.setUpdatedAt(Instant.now());
        return ActivityDtos.view(activities.save(copy), false);
    }

    public ActivityView archive(Long teacherId, String id) {
        Activity a = findOwned(teacherId, id);
        if (a.getStatus() != ActivityStatus.PRETE) {
            throw ApiException.invalidState("Seule une activité prête peut être archivée");
        }
        a.setStatus(ActivityStatus.ARCHIVEE);
        a.setUpdatedAt(Instant.now());
        return ActivityDtos.view(activities.save(a), isLocked(id));
    }

    public ActivityView restore(Long teacherId, String id) {
        Activity a = findOwned(teacherId, id);
        if (a.getStatus() != ActivityStatus.ARCHIVEE) {
            throw ApiException.invalidState("Cette activité n'est pas archivée");
        }
        a.setStatus(computeStatus(a));
        a.setUpdatedAt(Instant.now());
        return ActivityDtos.view(activities.save(a), isLocked(id));
    }

    /** Utilisé au lancement d'une session : seule une activité PRETE peut être lancée. */
    public Activity getReadyForLaunch(Long teacherId, String id) {
        Activity a = findOwned(teacherId, id);
        if (a.getStatus() != ActivityStatus.PRETE) {
            throw ApiException.conflict("ACTIVITY_NOT_READY", "Seule une activité prête peut être lancée");
        }
        return a;
    }

    public boolean isLocked(String activityId) {
        return sessions.existsActiveOrPlayedForActivity(activityId);
    }

    private void ensureNotLocked(String activityId) {
        if (isLocked(activityId)) {
            throw ApiException.conflict("ACTIVITY_LOCKED",
                    "Cette activité a déjà été utilisée dans une session : dupliquez-la pour la modifier");
        }
    }

    private Activity findOwned(Long teacherId, String id) {
        return activities.findById(id)
                .filter(a -> a.getTeacherId().equals(teacherId))
                .orElseThrow(() -> ApiException.notFound("ACTIVITY_NOT_FOUND", "Activité introuvable"));
    }

    private void apply(Activity a, ActivityRequest req) {
        // Quiz : questions à choix notées. Sondage : tous les types de questions, sans bonne réponse.
        a.setType(req.type() == null ? ActivityType.QUIZ : req.type());
        boolean poll = a.getType() == ActivityType.SONDAGE;
        a.setTitle(trim(req.title()));
        a.setDescription(trim(req.description()));
        List<Activity.Question> questions = new ArrayList<>();
        List<QuestionRequest> qReqs = req.questions() == null ? List.of() : req.questions();
        // Une image n'est gardée que si elle appartient à cet enseignant.
        Set<String> ownImages = images.ownedIds(a.getTeacherId(), qReqs.stream()
                .flatMap(q -> Stream.concat(Stream.of(q.imageId()),
                        q.choices() == null ? Stream.<String>empty() : q.choices().stream().map(ChoiceRequest::imageId)))
                .filter(Objects::nonNull)
                .toList());
        for (int i = 0; i < qReqs.size(); i++) {
            QuestionRequest qr = qReqs.get(i);
            QuestionKind kind = qr.kind() == null ? QuestionKind.CHOIX : qr.kind();
            List<Activity.Choice> choices = new ArrayList<>();
            // Seuls les choix et le classement gardent une liste ; seule une question à choix a des bonnes réponses.
            List<ChoiceRequest> cReqs = qr.choices() == null || !kind.usesChoices() ? List.of() : qr.choices();
            boolean graded = !poll && kind == QuestionKind.CHOIX;
            for (int j = 0; j < cReqs.size(); j++) {
                ChoiceRequest cr = cReqs.get(j);
                Activity.Choice choice = new Activity.Choice(idOrNew(cr.id()), j + 1, trim(cr.label()), graded && cr.correct());
                // Images de réponses : seulement pour les questions à choix.
                if (kind == QuestionKind.CHOIX) {
                    choice.setImageId(owned(ownImages, cr.imageId()));
                }
                choices.add(choice);
            }
            ChoiceMode mode = qr.choiceMode() == null || kind != QuestionKind.CHOIX ? ChoiceMode.UNIQUE : qr.choiceMode();
            Activity.Question question = new Activity.Question(idOrNew(qr.id()), i + 1, trim(qr.text()), kind, mode, choices);
            // Réponse attendue : seulement pour une réponse courte de quiz. Explication : pour les questions notées.
            if (!poll && kind == QuestionKind.COURTE) {
                question.setExpectedAnswer(trim(qr.expectedAnswer()));
            }
            if (!poll && (kind == QuestionKind.CHOIX || kind == QuestionKind.COURTE)) {
                question.setExplanation(trim(qr.explanation()));
            }
            question.setImageId(owned(ownImages, qr.imageId()));
            questions.add(question);
        }
        a.setQuestions(questions);
        a.setStatus(computeStatus(a));
        a.setUpdatedAt(Instant.now());
    }

    private static ActivityStatus computeStatus(Activity a) {
        return ActivityValidator.validate(a).isEmpty() ? ActivityStatus.PRETE : ActivityStatus.BROUILLON;
    }

    private static String owned(Set<String> ownImages, String imageId) {
        return imageId != null && ownImages.contains(imageId.trim()) ? imageId.trim() : null;
    }

    private static String idOrNew(String id) {
        return id == null || id.isBlank() ? newId() : id;
    }

    private static String newId() {
        return UUID.randomUUID().toString();
    }

    private static String trim(String s) {
        return s == null ? null : s.trim();
    }
}
