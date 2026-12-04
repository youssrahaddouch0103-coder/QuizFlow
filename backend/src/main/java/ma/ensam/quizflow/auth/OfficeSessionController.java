package ma.ensam.quizflow.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import ma.ensam.quizflow.auth.AuthDtos.AuthResponse;
import ma.ensam.quizflow.auth.AuthDtos.LoginRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.Locale;

@RestController
@RequestMapping(path = "/api/auth/office", consumes = MediaType.APPLICATION_JSON_VALUE)
public class OfficeSessionController {
    private static final String COOKIE = "qf_office_session";
    private final AuthService auth;
    private final GoogleAuthService google;
    private final GoogleTokenVerifier verifier;
    private final OfficeSessionService office;
    private final AuthRateLimitService limits;

    public OfficeSessionController(AuthService auth, GoogleAuthService google, GoogleTokenVerifier verifier,
                                   OfficeSessionService office, AuthRateLimitService limits) {
        this.auth = auth;
        this.google = google;
        this.verifier = verifier;
        this.office = office;
        this.limits = limits;
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody PasswordLogin body,
            @CookieValue(name = COOKIE, required = false) String proof, HttpServletRequest request) {
        limits.consume("office-login-ip", request.getRemoteAddr(), 20, Duration.ofMinutes(1));
        limits.consume("office-login-email", body.email().strip().toLowerCase(Locale.ROOT), 8, Duration.ofMinutes(1));
        var teacher = auth.authenticate(new LoginRequest(body.email(), body.password()));
        return response(office.start(teacher, body.remember(), proof));
    }

    @PostMapping("/google")
    public ResponseEntity<AuthResponse> google(@Valid @RequestBody GoogleLogin body,
            @CookieValue(name = COOKIE, required = false) String proof, HttpServletRequest request) {
        if (verifier.clientId().isEmpty()) throw GoogleTokenVerifier.unavailable();
        limits.consume("google-office-redeem-ip", request.getRemoteAddr(), 20, Duration.ofMinutes(1));
        return response(google.redeemOfficeCode(body.code(), body.remember(), proof));
    }

    @PostMapping("/session")
    public ResponseEntity<AuthResponse> session(@CookieValue(name = COOKIE, required = false) String proof,
                                                 HttpServletRequest request) {
        if (proof != null) limits.consume("office-restore-ip", request.getRemoteAddr(), 60, Duration.ofMinutes(1));
        return office.restore(proof)
                .map(session -> ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(session))
                .orElseGet(() -> ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build());
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@CookieValue(name = COOKIE, required = false) String proof) {
        office.logout(proof);
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.SET_COOKIE, cookie(null).toString()).build();
    }

    private static ResponseEntity<AuthResponse> response(OfficeSessionService.Login login) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.SET_COOKIE, cookie(login.proof()).toString()).body(login.session());
    }

    private static ResponseCookie cookie(String proof) {
        return ResponseCookie.from(COOKIE, proof == null ? "" : proof)
                .httpOnly(true).secure(true).sameSite("Strict").path("/api/auth/office")
                .maxAge(proof == null ? Duration.ZERO : OfficeSessionService.LIFETIME).build();
    }

    public record PasswordLogin(@NotBlank @Size(max = 255) String email,
                                @NotBlank @Size(max = 1024) String password, boolean remember) {
        @Override public String toString() { return "PasswordLogin[confidentiel]"; }
    }

    public record GoogleLogin(@NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{32}",
            message = "Collez le code complet affiché dans le navigateur.") String code, boolean remember) {
        @Override public String toString() { return "GoogleLogin[confidentiel]"; }
    }
}
