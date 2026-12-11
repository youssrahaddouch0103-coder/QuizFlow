package ma.ensam.quizflow.common;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/**
 * Petit générateur de classeurs Excel (.xlsx), sans dépendance : un .xlsx est un zip de fichiers XML.
 * Le texte est écrit en « chaîne en ligne » : Excel ne l'interprète jamais comme une formule
 * (un pseudo comme « =1+1 » reste du texte).
 */
public final class XlsxWriter {

    /** Styles disponibles (l'ordre suit cellXfs dans styles.xml). */
    public enum Style { NORMAL, HEADER, GOOD, BAD, PARTIAL, TITLE, PERCENT, WRAP }

    public record Cell(Object value, Style style) {
        public static Cell of(Object value) {
            return new Cell(value, Style.NORMAL);
        }

        public static Cell of(Object value, Style style) {
            return new Cell(value, style);
        }
    }

    /** Une feuille : lignes de cellules, largeurs de colonnes, lignes/colonnes figées. */
    public static final class Sheet {
        private final String name;
        private final List<List<Cell>> rows = new ArrayList<>();
        private final List<Integer> widths = new ArrayList<>();
        private boolean rightToLeft;
        private int frozenRows;
        private int frozenColumns;

        public Sheet(String name) {
            this.name = safeSheetName(name);
        }

        public Sheet row(List<Cell> cells) {
            rows.add(cells);
            return this;
        }

        public Sheet row(Cell... cells) {
            // Arrays.asList accepte les cellules vides (null).
            return row(Arrays.asList(cells));
        }

        public Sheet widths(int... characters) {
            widths.clear();
            for (int w : characters) {
                widths.add(w);
            }
            return this;
        }

        public Sheet width(int column, int characters) {
            while (widths.size() <= column) {
                widths.add(12);
            }
            widths.set(column, characters);
            return this;
        }

        public Sheet rightToLeft(boolean value) {
            this.rightToLeft = value;
            return this;
        }

        public Sheet freeze(int rowsCount, int columnsCount) {
            this.frozenRows = rowsCount;
            this.frozenColumns = columnsCount;
            return this;
        }

        public String name() {
            return name;
        }

        public List<List<Cell>> rows() {
            return rows;
        }
    }

    private XlsxWriter() {
    }

    public static byte[] write(List<Sheet> sheets) {
        if (sheets.isEmpty()) {
            throw new IllegalArgumentException("Au moins une feuille");
        }
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(bytes, StandardCharsets.UTF_8)) {
            put(zip, "[Content_Types].xml", contentTypes(sheets.size()));
            put(zip, "_rels/.rels", """
                    <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                    <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\
                    <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>\
                    </Relationships>""");
            put(zip, "xl/workbook.xml", workbook(sheets));
            put(zip, "xl/_rels/workbook.xml.rels", workbookRels(sheets.size()));
            put(zip, "xl/styles.xml", STYLES);
            for (int i = 0; i < sheets.size(); i++) {
                put(zip, "xl/worksheets/sheet" + (i + 1) + ".xml", sheet(sheets.get(i)));
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return bytes.toByteArray();
    }

    private static void put(ZipOutputStream zip, String path, String content) throws IOException {
        zip.putNextEntry(new ZipEntry(path));
        zip.write(content.getBytes(StandardCharsets.UTF_8));
        zip.closeEntry();
    }

    private static String contentTypes(int sheetCount) {
        StringBuilder sb = new StringBuilder("""
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\
                <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\
                <Default Extension="xml" ContentType="application/xml"/>\
                <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>\
                <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>""");
        for (int i = 1; i <= sheetCount; i++) {
            sb.append("<Override PartName=\"/xl/worksheets/sheet").append(i)
                    .append(".xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>");
        }
        return sb.append("</Types>").toString();
    }

    private static String workbook(List<Sheet> sheets) {
        StringBuilder sb = new StringBuilder("""
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" \
                xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>""");
        List<String> used = new ArrayList<>();
        for (int i = 0; i < sheets.size(); i++) {
            String name = sheets.get(i).name();
            // Deux feuilles ne peuvent pas porter le même nom.
            String unique = name;
            for (int n = 2; used.contains(unique.toLowerCase()); n++) {
                String suffix = " (" + n + ")";
                unique = name.substring(0, Math.min(name.length(), 31 - suffix.length())) + suffix;
            }
            used.add(unique.toLowerCase());
            sb.append("<sheet name=\"").append(escape(unique)).append("\" sheetId=\"").append(i + 1)
                    .append("\" r:id=\"rId").append(i + 1).append("\"/>");
        }
        return sb.append("</sheets></workbook>").toString();
    }

    private static String workbookRels(int sheetCount) {
        StringBuilder sb = new StringBuilder("""
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">""");
        for (int i = 1; i <= sheetCount; i++) {
            sb.append("<Relationship Id=\"rId").append(i)
                    .append("\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet")
                    .append(i).append(".xml\"/>");
        }
        sb.append("<Relationship Id=\"rId").append(sheetCount + 1)
                .append("\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/>");
        return sb.append("</Relationships>").toString();
    }

    private static String sheet(Sheet sheet) {
        StringBuilder sb = new StringBuilder("""
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0\"""");
        if (sheet.rightToLeft) {
            sb.append(" rightToLeft=\"1\"");
        }
        sb.append(">");
        if (sheet.frozenRows > 0 || sheet.frozenColumns > 0) {
            String pane = sheet.frozenRows > 0 && sheet.frozenColumns > 0 ? "bottomRight"
                    : sheet.frozenRows > 0 ? "bottomLeft" : "topRight";
            sb.append("<pane");
            if (sheet.frozenColumns > 0) {
                sb.append(" xSplit=\"").append(sheet.frozenColumns).append("\"");
            }
            if (sheet.frozenRows > 0) {
                sb.append(" ySplit=\"").append(sheet.frozenRows).append("\"");
            }
            sb.append(" topLeftCell=\"").append(ref(sheet.frozenColumns, sheet.frozenRows))
                    .append("\" activePane=\"").append(pane).append("\" state=\"frozen\"/>");
        }
        sb.append("</sheetView></sheetViews>");
        if (!sheet.widths.isEmpty()) {
            sb.append("<cols>");
            for (int i = 0; i < sheet.widths.size(); i++) {
                sb.append("<col min=\"").append(i + 1).append("\" max=\"").append(i + 1).append("\" width=\"")
                        .append(sheet.widths.get(i)).append("\" customWidth=\"1\"/>");
            }
            sb.append("</cols>");
        }
        sb.append("<sheetData>");
        for (int r = 0; r < sheet.rows.size(); r++) {
            sb.append("<row r=\"").append(r + 1).append("\">");
            List<Cell> cells = sheet.rows.get(r);
            for (int c = 0; c < cells.size(); c++) {
                Cell cell = cells.get(c);
                if (cell == null || cell.value() == null) {
                    continue;
                }
                String style = cell.style() == null || cell.style() == Style.NORMAL ? ""
                        : " s=\"" + cell.style().ordinal() + "\"";
                sb.append("<c r=\"").append(ref(c, r)).append("\"").append(style);
                if (cell.value() instanceof Number n) {
                    double d = n.doubleValue();
                    sb.append("><v>").append(Double.isFinite(d) ? number(n) : "0").append("</v></c>");
                } else {
                    sb.append(" t=\"inlineStr\"><is><t xml:space=\"preserve\">")
                            .append(escape(String.valueOf(cell.value()))).append("</t></is></c>");
                }
            }
            sb.append("</row>");
        }
        return sb.append("</sheetData></worksheet>").toString();
    }

    private static String number(Number n) {
        if (n instanceof Integer || n instanceof Long) {
            return n.toString();
        }
        String s = Double.toString(n.doubleValue());
        return s.endsWith(".0") ? s.substring(0, s.length() - 2) : s;
    }

    /** Référence de cellule : colonne 0 → A, 26 → AA ; ligne 0 → 1. */
    static String ref(int column, int row) {
        StringBuilder letters = new StringBuilder();
        for (int c = column; c >= 0; c = c / 26 - 1) {
            letters.insert(0, (char) ('A' + c % 26));
        }
        return letters.toString() + (row + 1);
    }

    static String safeSheetName(String name) {
        String clean = name == null ? "" : name.replaceAll("[\\[\\]:*?/\\\\]", " ").strip();
        if (clean.startsWith("'")) {
            clean = clean.substring(1);
        }
        if (clean.isEmpty()) {
            clean = "Feuille";
        }
        return clean.length() > 31 ? clean.substring(0, 31) : clean;
    }

    /** Échappe le XML et retire les caractères interdits en XML 1.0 (contrôles, demi-paires isolées). */
    static String escape(String text) {
        StringBuilder sb = new StringBuilder(text.length());
        for (int i = 0; i < text.length(); i++) {
            char ch = text.charAt(i);
            switch (ch) {
                case '&' -> sb.append("&amp;");
                case '<' -> sb.append("&lt;");
                case '>' -> sb.append("&gt;");
                case '"' -> sb.append("&quot;");
                default -> {
                    if (Character.isHighSurrogate(ch) && i + 1 < text.length() && Character.isLowSurrogate(text.charAt(i + 1))) {
                        sb.append(ch).append(text.charAt(++i));
                    } else if (ch == '\t' || ch == '\n' || ch == '\r'
                            || (ch >= 0x20 && ch <= 0xD7FF) || (ch >= 0xE000 && ch <= 0xFFFD)) {
                        sb.append(ch);
                    }
                }
            }
        }
        return sb.toString();
    }

    private static final String STYLES = """
            <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
            <styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">\
            <fonts count="3">\
            <font><sz val="11"/><name val="Calibri"/><family val="2"/></font>\
            <font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>\
            <font><b/><sz val="14"/><name val="Calibri"/><family val="2"/></font>\
            </fonts>\
            <fills count="6">\
            <fill><patternFill patternType="none"/></fill>\
            <fill><patternFill patternType="gray125"/></fill>\
            <fill><patternFill patternType="solid"><fgColor rgb="FFDCE6F5"/><bgColor indexed="64"/></patternFill></fill>\
            <fill><patternFill patternType="solid"><fgColor rgb="FFC6EFCE"/><bgColor indexed="64"/></patternFill></fill>\
            <fill><patternFill patternType="solid"><fgColor rgb="FFFFC7CE"/><bgColor indexed="64"/></patternFill></fill>\
            <fill><patternFill patternType="solid"><fgColor rgb="FFFFEB9C"/><bgColor indexed="64"/></patternFill></fill>\
            </fills>\
            <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>\
            <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>\
            <cellXfs count="8">\
            <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>\
            <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>\
            <xf numFmtId="0" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1"/>\
            <xf numFmtId="0" fontId="0" fillId="4" borderId="0" xfId="0" applyFill="1"/>\
            <xf numFmtId="0" fontId="0" fillId="5" borderId="0" xfId="0" applyFill="1"/>\
            <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>\
            <xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>\
            <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>\
            </cellXfs>\
            <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>\
            </styleSheet>""";
}
