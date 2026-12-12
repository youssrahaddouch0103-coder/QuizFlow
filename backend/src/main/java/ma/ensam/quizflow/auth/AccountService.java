package ma.ensam.quizflow.auth;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import ma.ensam.quizflow.activity.ActivityRepository;
import ma.ensam.quizflow.auth.AccountDtos.AccountStats;
import ma.ensam.quizflow.auth.AccountDtos.AccountView;
import ma.ensam.quizflow.auth.AuthDtos.AuthResponse;
import ma.ensam.quizflow.auth.AuthDtos.TeacherView;
import ma.ensam.quizflow.common.ApiException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Réglages du compte : nom affiché, mot de passe, déconnexion des autres appareils et statistiques.
 * Toute opération qui invalide les jetons renvoie un nouveau jeton pour l'appareil courant.
 */
@Service
public class AccountService {

    private final TeacherRepository teachers;
    private final ActivityRepository activities;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final AuthRateLimitService limits;
    private final JdbcTemplate jdbc;

    public AccountService(TeacherRepository teachers, ActivityRepository activities, PasswordEncoder encoder,
                          JwtService jwt, AuthRateLimitService limits, JdbcTemplate jdbc) {
        this.teachers = teachers;
        this.activities = activities;
        this.encoder = encoder;
        this.jwt = jwt;
        this.limits = limits;
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public AccountView view(long teacherId) {
        Teacher teacher = find(teacherId);
        Boolean google = jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM teacher_google_accounts WHERE teacher_id = ?)", Boolean.class, teacherId);
        AccountStats stats = jdbc.queryForObject("""
                SELECT
                  (SELECT count(*) FROM sessions WHERE teacher_id = ? AND state = 'TERMINEE') AS sessions,
                  (SELECT count(*) FROM participants p JOIN sessions s ON s.id = p.session_id
                    WHERE s.teacher_id = ?) AS participants
                """, (rs, row) -> new AccountStats(
                activities.countByTeacherId(teacherId), rs.getLong("sessions"), rs.getLong("participants")),
                teacherId, teacherId);
        return new AccountView(teacher.getId(), teacher.getEmail(), teacher.getDisplayName(), teacher.getCreatedAt(),
                teacher.isPasswordSet(), Boolean.TRUE.equals(google), stats);
    }

    @Transactional
    public AuthResponse rename(long teacherId, String displayName) {
        String name = displayName.strip();
        if (name.isEmpty()) throw ApiException.badRequest("VALIDATION_ERROR", "Indiquez un nom.");
        Teacher teacher = find(teacherId);
        teacher.rename(name);
        return session(teachers.saveAndFlush(teacher));
    }

    @Transactional
    public AuthResponse changePassword(long teacherId, String currentPassword, String newPassword) {
        limits.consume("account-password", String.valueOf(teacherId), 10, Duration.ofMinutes(15));
        if (newPassword.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw ApiException.badRequest("VALIDATION_ERROR", "Choisissez un mot de passe plus court.");
        }
        Teacher teacher = find(teacherId);
        if (teacher.isPasswordSet()) {
            if (currentPassword == null || !encoder.matches(currentPassword, teacher.getPasswordHash())) {
                throw ApiException.badRequest("WRONG_PASSWORD", "Le mot de passe actuel est incorrect.");
            }
            if (encoder.matches(newPassword, teacher.getPasswordHash())) {
                throw ApiException.badRequest("SAME_PASSWORD", "Choisissez un mot de passe différent de l’actuel.");
            }
        }
        teacher.changePassword(encoder.encode(newPassword));
        jdbc.update("DELETE FROM password_reset_codes WHERE teacher_id = ?", teacherId);
        return session(teachers.saveAndFlush(teacher));
    }

    @Transactional
    public AuthResponse logoutOtherDevices(long teacherId) {
        Teacher teacher = find(teacherId);
        teacher.revokeSessions();
        return session(teachers.saveAndFlush(teacher));
    }

    private AuthResponse session(Teacher teacher) {
        return new AuthResponse(jwt.generate(teacher), TeacherView.of(teacher));
    }

    private Teacher find(long teacherId) {
        return teachers.findById(teacherId)
                .orElseThrow(() -> ApiException.unauthorized("UNAUTHORIZED", "Session expirée."));
    }
}
