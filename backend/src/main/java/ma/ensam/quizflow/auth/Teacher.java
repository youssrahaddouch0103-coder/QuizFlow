package ma.ensam.quizflow.auth;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "teachers")
public class Teacher {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String email;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Column(name = "auth_version", nullable = false)
    private long authVersion;

    @Column(name = "display_name", nullable = false)
    private String displayName;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    /** Faux pour un compte créé avec Google : son mot de passe aléatoire n'est connu de personne. */
    @Column(name = "password_set", nullable = false)
    private boolean passwordSet = true;

    protected Teacher() {
    }

    public Teacher(String email, String passwordHash, String displayName) {
        this.email = email;
        this.passwordHash = passwordHash;
        this.displayName = displayName;
    }

    public Long getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public long getAuthVersion() {
        return authVersion;
    }

    public String getDisplayName() {
        return displayName;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public boolean isPasswordSet() {
        return passwordSet;
    }

    /** Compte créé avec Google : aucun mot de passe connu. */
    void markPasswordUnknown() {
        this.passwordSet = false;
    }

    /** Nouveau mot de passe : les autres sessions (navigateurs, PowerPoint, Teams) sont fermées. */
    void changePassword(String hash) {
        this.passwordHash = hash;
        this.passwordSet = true;
        this.authVersion++;
    }

    void rename(String displayName) {
        this.displayName = displayName;
    }

    /** Invalide tous les jetons déjà émis. */
    void revokeSessions() {
        this.authVersion++;
    }
}
