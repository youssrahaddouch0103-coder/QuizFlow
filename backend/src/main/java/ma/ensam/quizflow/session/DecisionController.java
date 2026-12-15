package ma.ensam.quizflow.session;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import ma.ensam.quizflow.auth.TeacherPrincipal;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/sessions/{id}/decisions")
public class DecisionController {
    private final DecisionService service;
    public DecisionController(DecisionService service) { this.service = service; }
    public record ConfirmRequest(@NotBlank @Size(max=255) String questionId,
        @NotBlank @Size(max=255) String optionId,
        @NotBlank @Size(max=1000) String decision,
        @Size(max=1000) String action, @Size(max=120) String responsible, LocalDate dueDate) {}
    @GetMapping
    public List<SessionDecision> list(@AuthenticationPrincipal TeacherPrincipal user, @PathVariable UUID id) {
        return service.list(user.id(), id);
    }
    @PostMapping
    @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    public SessionDecision confirm(@AuthenticationPrincipal TeacherPrincipal user, @PathVariable UUID id,
                                  @Valid @RequestBody ConfirmRequest request) {
        return service.confirm(user.id(), id, request);
    }
}
