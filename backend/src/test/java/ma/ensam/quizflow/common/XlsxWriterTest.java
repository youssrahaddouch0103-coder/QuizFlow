package ma.ensam.quizflow.common;

import ma.ensam.quizflow.common.XlsxWriter.Cell;
import ma.ensam.quizflow.common.XlsxWriter.Sheet;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import static org.assertj.core.api.Assertions.assertThat;

class XlsxWriterTest {

    @Test
    void cellReferencesUseExcelColumnLetters() {
        assertThat(XlsxWriter.ref(0, 0)).isEqualTo("A1");
        assertThat(XlsxWriter.ref(25, 9)).isEqualTo("Z10");
        assertThat(XlsxWriter.ref(26, 0)).isEqualTo("AA1");
        assertThat(XlsxWriter.ref(701, 0)).isEqualTo("ZZ1");
    }

    @Test
    void textIsEscapedAndInvalidXmlCharactersAreRemoved() {
        assertThat(XlsxWriter.escape("a < b & \"c\" \u0001ok")).isEqualTo("a &lt; b &amp; &quot;c&quot; ok");
        assertThat(XlsxWriter.escape("🎉")).isEqualTo("🎉");
    }

    @Test
    void sheetNamesFollowExcelRules() {
        assertThat(XlsxWriter.safeSheetName("Résultats [2/3]")).isEqualTo("Résultats  2 3");
        assertThat(XlsxWriter.safeSheetName("x".repeat(40))).hasSize(31);
        assertThat(XlsxWriter.safeSheetName("  ")).isEqualTo("Feuille");
    }

    @Test
    void textThatLooksLikeAFormulaStaysText() throws Exception {
        Sheet sheet = new Sheet("Test").row(Cell.of("=1+1"), Cell.of(42), null);
        String xml = entries(XlsxWriter.write(List.of(sheet))).get("xl/worksheets/sheet1.xml");
        assertThat(xml).contains("t=\"inlineStr\"><is><t xml:space=\"preserve\">=1+1</t>")
                .contains("<c r=\"B1\"><v>42</v></c>")
                .doesNotContain("<f>");
    }

    @Test
    void workbookContainsEveryRequiredPart() throws Exception {
        Map<String, String> parts = entries(XlsxWriter.write(List.of(new Sheet("A"), new Sheet("A"))));
        assertThat(parts).containsKeys("[Content_Types].xml", "_rels/.rels", "xl/workbook.xml",
                "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml");
        // Deux feuilles ne peuvent pas avoir le même nom.
        assertThat(parts.get("xl/workbook.xml")).contains("name=\"A\"").contains("name=\"A (2)\"");
    }

    private static Map<String, String> entries(byte[] zip) throws Exception {
        Map<String, String> parts = new HashMap<>();
        try (ZipInputStream in = new ZipInputStream(new ByteArrayInputStream(zip))) {
            for (ZipEntry e; (e = in.getNextEntry()) != null; ) {
                parts.put(e.getName(), new String(in.readAllBytes(), StandardCharsets.UTF_8));
            }
        }
        return parts;
    }
}
