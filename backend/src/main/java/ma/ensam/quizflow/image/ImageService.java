package ma.ensam.quizflow.image;

import ma.ensam.quizflow.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Images des questions, rangées dans PostgreSQL. Le navigateur les réduit avant l'envoi
 * (1600 px au plus), ce qui les garde légères ; le serveur vérifie quand même taille et format.
 */
@Service
public class ImageService {

    public static final int MAX_BYTES = 3 * 1024 * 1024;
    /** Garde-fou contre un remplissage abusif de la base. */
    static final int MAX_IMAGES_PER_TEACHER = 2000;

    private final JdbcTemplate jdbc;

    public ImageService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record StoredImage(String contentType, byte[] data) {}

    public UUID store(Long teacherId, byte[] data) {
        if (data == null || data.length == 0) {
            throw ApiException.badRequest("EMPTY_FILE", "Le fichier est vide");
        }
        if (data.length > MAX_BYTES) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "IMAGE_TOO_LARGE", "Image trop lourde : 3 Mo maximum.");
        }
        ImageType type = ImageType.detect(data).orElseThrow(() -> ApiException.badRequest("IMAGE_FORMAT",
                "Format d'image non pris en charge : utilisez PNG, JPEG, GIF ou WebP."));
        Integer count = jdbc.queryForObject("SELECT count(*) FROM images WHERE teacher_id = ?", Integer.class, teacherId);
        if (count != null && count >= MAX_IMAGES_PER_TEACHER) {
            throw ApiException.conflict("IMAGE_QUOTA", "Nombre maximal d'images atteint.");
        }
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO images (id, teacher_id, content_type, size_bytes, data) VALUES (?, ?, ?, ?, ?)",
                id, teacherId, type.contentType(), data.length, data);
        return id;
    }

    public Optional<StoredImage> find(UUID id) {
        return jdbc.query("SELECT content_type, data FROM images WHERE id = ?",
                (rs, i) -> new StoredImage(rs.getString(1), rs.getBytes(2)), id).stream().findFirst();
    }

    /** Parmi ces identifiants, ceux qui désignent une image de cet enseignant. */
    public Set<String> ownedIds(Long teacherId, Collection<String> ids) {
        List<UUID> uuids = ids.stream().map(ImageService::parse).filter(u -> u != null).distinct().toList();
        if (uuids.isEmpty()) {
            return Set.of();
        }
        String marks = String.join(",", uuids.stream().map(u -> "?").toList());
        Object[] args = new Object[uuids.size() + 1];
        args[0] = teacherId;
        for (int i = 0; i < uuids.size(); i++) {
            args[i + 1] = uuids.get(i);
        }
        return new HashSet<>(jdbc.query("SELECT id FROM images WHERE teacher_id = ? AND id IN (" + marks + ")",
                (rs, i) -> rs.getObject(1, UUID.class).toString(), args));
    }

    static UUID parse(String id) {
        if (id == null || id.isBlank()) {
            return null;
        }
        try {
            return UUID.fromString(id.trim());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
