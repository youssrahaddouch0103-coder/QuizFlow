package ma.ensam.quizflow.image;

import ma.ensam.quizflow.auth.TeacherPrincipal;
import ma.ensam.quizflow.common.ApiException;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Duration;
import java.util.UUID;

/**
 * Envoi d'une image par l'enseignant, et lecture publique : les étudiants voient les images
 * sans compte. L'identifiant est aléatoire (UUID), il ne se devine pas.
 */
@RestController
public class ImageController {

    private final ImageService images;

    public ImageController(ImageService images) {
        this.images = images;
    }

    public record ImageUploaded(String id) {}

    @PostMapping(value = "/api/images", consumes = "multipart/form-data")
    @ResponseStatus(HttpStatus.CREATED)
    public ImageUploaded upload(@AuthenticationPrincipal TeacherPrincipal teacher,
                                @RequestParam("file") MultipartFile file) throws IOException {
        if (file.getSize() > ImageService.MAX_BYTES) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "IMAGE_TOO_LARGE", "Image trop lourde : 3 Mo maximum.");
        }
        return new ImageUploaded(images.store(teacher.id(), file.getBytes()).toString());
    }

    @GetMapping("/api/public/images/{id}")
    public ResponseEntity<byte[]> get(@PathVariable String id) {
        UUID uuid = ImageService.parse(id);
        ImageService.StoredImage image = uuid == null ? null : images.find(uuid).orElse(null);
        if (image == null) {
            throw ApiException.notFound("IMAGE_NOT_FOUND", "Image introuvable");
        }
        // Une image ne change jamais (une nouvelle image a un nouvel identifiant) : cache long.
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(image.contentType()))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .header("Content-Security-Policy", "default-src 'none'; sandbox")
                .body(image.data());
    }
}
