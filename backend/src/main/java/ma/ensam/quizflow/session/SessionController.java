package ma.ensam.quizflow.session;

import jakarta.validation.Valid;
import ma.ensam.quizflow.auth.TeacherPrincipal;
import ma.ensam.quizflow.session.SessionDtos.*;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

/** Pilotage des sessions par l'enseignant. */
@RestController
@RequestMapping("/api/sessions")
public class SessionController {

    private final SessionService service;
    private final IdeaSynthesisService ideas;
    private final LiveTranslationService translations;

    public SessionController(SessionService service, IdeaSynthesisService ideas, LiveTranslationService translations) {
        this.service = service;
        this.ideas = ideas;
        this.translations = translations;
    }

    /** scope = active | finished (facultatif). */
    @GetMapping
    public List<SessionSummary> list(@AuthenticationPrincipal TeacherPrincipal teacher,
                                     @RequestParam(required = false) String scope) {
        return service.list(teacher.id(), scope);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TeacherSessionView launch(@AuthenticationPrincipal TeacherPrincipal teacher,
                                     @Valid @RequestBody LaunchRequest req) {
        return service.launch(teacher.id(), req.activityId());
    }

    @GetMapping("/{id}")
    public TeacherSessionView get(@AuthenticationPrincipal TeacherPrincipal teacher, @PathVariable UUID id) {
        return service.get(teacher.id(), id);
    }

    @PostMapping("/{id}/start")
    public TeacherSessionView start(@AuthenticationPrincipal TeacherPrincipal teacher, @PathVariable UUID id,
                                    @Valid @RequestBody(required = false) TimerRequest timer) {
        return service.start(teacher.id(), id, timer == null ? null : timer.durationSeconds());
    }

    @PostMapping("/{id}/questions/close")
    public TeacherSessionView close(@AuthenticationPrincipal TeacherPrincipal teacher, @PathVariable UUID id) {
        return service.closeQuestion(teacher.id(), id);
    }

    @PostMapping("/{id}/questions/next")
    public TeacherSessionView next(@AuthenticationPrincipal TeacherPrincipal teacher, @PathVariable UUID id,
                                   @Valid @RequestBody(required = false) TimerRequest timer) {
        return service.next(teacher.id(), id, timer == null ? null : timer.durationSeconds());
    }

    @PostMapping("/{id}/end")
    public ResultsView end(@AuthenticationPrincipal TeacherPrincipal teacher, @PathVariable UUID id) {
        return service.end(teacher.id(), id);
    }

    @PostMapping("/{id}/cancel")
    public TeacherSessionView cancel(@AuthenticationPrincipal TeacherPrincipal teacher, @PathVariable UUID id) {
        return service.cancel(teacher.id(), id);
    }

    /** Question du public ou idée : marquer comme traitée (done) ou masquer (hidden). */
    @PostMapping("/{id}/contributions/{contributionId}")
    public LiveStats moderate(@AuthenticationPrincipal TeacherPrincipal teacher, @PathVariable UUID id,
                              @PathVariable UUID contributionId, @RequestBody ModerationRequest req) {
        return service.moderate(teacher.id(), id, contributionId, req.done(), req.hidden());
    }

    /** Question « Idées » en cours : l'IA regroupe les idées proches et résume l'ensemble (lang : fr, en ou ar). */
    @PostMapping("/{id}/ideas/synthesis")
    public LiveStats synthesize(@AuthenticationPrincipal TeacherPrincipal teacher, @PathVariable UUID id,
                                @RequestParam(required = false) String lang) {
        return ideas.synthesize(teacher.id(), id, lang);
    }

    /** Public multilingue : la question en cours et ce que le public a écrit, traduits pour l'animateur. */
    @GetMapping("/{id}/translation")
    public TranslationView translation(@AuthenticationPrincipal TeacherPrincipal teacher, @PathVariable UUID id,
                                       @RequestParam(required = false) String lang) {
        return translations.forTeacher(teacher.id(), id, lang);
    }

    @GetMapping("/{id}/results")
    public ResultsView results(@AuthenticationPrincipal TeacherPrincipal teacher, @PathVariable UUID id) {
        return service.results(teacher.id(), id);
    }

    /** Résultats au format Excel. lang : fr, en ou ar ; tz : fuseau horaire pour la date (ex. Africa/Casablanca). */
    @GetMapping("/{id}/export")
    public ResponseEntity<byte[]> export(@AuthenticationPrincipal TeacherPrincipal teacher, @PathVariable UUID id,
                                         @RequestParam(required = false) String lang,
                                         @RequestParam(required = false) String tz) {
        SessionService.Export export = service.export(teacher.id(), id, lang, tz);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(export.filename(), StandardCharsets.UTF_8).build().toString())
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(export.content());
    }
}
