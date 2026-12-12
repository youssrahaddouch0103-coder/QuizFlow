package ma.ensam.quizflow.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;

/** Réglages du compte enseignant. */
public final class AccountDtos {

    private AccountDtos() {
    }

    public record AccountStats(long activities, long sessions, long participants) {}

    public record AccountView(
            Long id,
            String email,
            String displayName,
            Instant createdAt,
            boolean passwordSet,
            boolean googleLinked,
            AccountStats stats) {}

    public record RenameRequest(@NotBlank @Size(max = 100) String displayName) {}

    /** {@code currentPassword} est facultatif seulement si le compte n'a pas encore de mot de passe connu. */
    public record PasswordChangeRequest(
            @Size(max = 100) String currentPassword,
            @NotBlank @Size(min = 8, max = 100, message = "8 caractères minimum") String newPassword) {}
}
