package ma.ensam.quizflow.auth;

import ma.ensam.quizflow.auth.AuthDtos.AuthResponse;
import ma.ensam.quizflow.auth.AuthDtos.TeacherView;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;

@Service
public class OfficeSessionService {
    static final Duration LIFETIME = Duration.ofDays(14);
    private final JdbcTemplate jdbc;
    private final TeacherRepository teachers;
    private final VerificationCodeService codes;
    private final JwtService jwt;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    public OfficeSessionService(JdbcTemplate jdbc, TeacherRepository teachers, VerificationCodeService codes,
                                JwtService jwt, Clock clock) {
        this.jdbc = jdbc;
        this.teachers = teachers;
        this.codes = codes;
        this.jwt = jwt;
        this.clock = clock;
    }

    @Transactional
    public Login start(Teacher teacher, boolean remember, String previousProof) {
        logout(previousProof);
        if (!remember) return new Login(response(teacher, null), null);
        var now = clock.instant();
        var expiresAt = now.plus(LIFETIME);
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String proof = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        jdbc.update("DELETE FROM office_remembered_sessions WHERE expires_at <= ?", Timestamp.from(now));
        jdbc.update("""
                INSERT INTO office_remembered_sessions (proof_hash, teacher_id, auth_version, expires_at)
                VALUES (?, ?, ?, ?)
                """, hash(proof), teacher.getId(), teacher.getAuthVersion(), Timestamp.from(expiresAt));
        return new Login(response(teacher, expiresAt), proof);
    }

    @Transactional(readOnly = true)
    public Optional<AuthResponse> restore(String proof) {
        if (!valid(proof)) return Optional.empty();
        var saved = jdbc.query("""
                SELECT teacher_id, auth_version, expires_at FROM office_remembered_sessions
                WHERE proof_hash = ? AND expires_at > ?
                """, (rs, index) -> new Remembered(rs.getLong(1), rs.getLong(2), rs.getTimestamp(3).toInstant()),
                hash(proof), Timestamp.from(clock.instant())).stream().findFirst();
        return saved.flatMap(session -> teachers.findById(session.teacherId())
                .filter(teacher -> teacher.getAuthVersion() == session.authVersion())
                .map(teacher -> response(teacher, session.expiresAt())));
    }

    @Transactional
    public void logout(String proof) {
        if (valid(proof)) jdbc.update("DELETE FROM office_remembered_sessions WHERE proof_hash = ?", hash(proof));
    }

    private AuthResponse response(Teacher teacher, Instant deadline) {
        return new AuthResponse(jwt.generate(teacher, deadline), TeacherView.of(teacher));
    }

    private static boolean valid(String proof) {
        return proof != null && proof.matches("[A-Za-z0-9_-]{43}");
    }

    private String hash(String proof) {
        return codes.bucket("office-remembered-session", proof);
    }

    private record Remembered(long teacherId, long authVersion, Instant expiresAt) {}

    record Login(AuthResponse session, String proof) {
        @Override public String toString() { return "Login[confidentiel]"; }
    }
}
