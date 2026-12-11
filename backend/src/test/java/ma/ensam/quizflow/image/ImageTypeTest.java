package ma.ensam.quizflow.image;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

class ImageTypeTest {

    private static byte[] bytes(int... values) {
        byte[] b = new byte[16];
        for (int i = 0; i < values.length; i++) {
            b[i] = (byte) values[i];
        }
        return b;
    }

    @Test
    void recognisesImagesByTheirFirstBytes() {
        assertThat(ImageType.detect(bytes(0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A))).contains(ImageType.PNG);
        assertThat(ImageType.detect(bytes(0xFF, 0xD8, 0xFF, 0xE0))).contains(ImageType.JPEG);
        assertThat(ImageType.detect(bytes('G', 'I', 'F', '8', '9', 'a'))).contains(ImageType.GIF);
        assertThat(ImageType.detect("RIFF\0\0\0\0WEBPVP8 ".getBytes(StandardCharsets.ISO_8859_1))).contains(ImageType.WEBP);
    }

    @Test
    void refusesSvgHtmlAndTinyFiles() {
        assertThat(ImageType.detect("<svg xmlns=\"http://www.w3.org/2000/svg\">".getBytes(StandardCharsets.UTF_8))).isEmpty();
        assertThat(ImageType.detect("<html><script>".getBytes(StandardCharsets.UTF_8))).isEmpty();
        assertThat(ImageType.detect(new byte[]{(byte) 0x89, 'P'})).isEmpty();
        assertThat(ImageType.detect(null)).isEmpty();
    }

    @Test
    void parsesOnlyValidIdentifiers() {
        assertThat(ImageService.parse("not-a-uuid")).isNull();
        assertThat(ImageService.parse(" ")).isNull();
        assertThat(ImageService.parse("123e4567-e89b-12d3-a456-426614174000")).isNotNull();
    }
}
