package nl.sozpublishing.api.common.export;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * A CSV file the way Dutch Excel wants it (§9.9): a semicolon between cells, a comma as decimal
 * sign, and a UTF-8 byte order mark in front, so Arabic and Kurdish names open correctly. A text
 * cell that starts with =, +, - or @ is prefixed with an apostrophe, so a spreadsheet never reads
 * it as a formula.
 */
public final class CsvFile {

    private static final byte[] BOM = {(byte) 0xEF, (byte) 0xBB, (byte) 0xBF};
    private static final String SEPARATOR = ";";
    private static final String NEWLINE = "\r\n";

    private final List<String> rows = new ArrayList<>();

    public CsvFile(String... header) {
        row((Object[]) header);
    }

    /** One row. A null cell becomes empty, a number gets a comma, a date stays ISO. */
    public CsvFile row(Object... cells) {
        StringBuilder line = new StringBuilder();
        for (int i = 0; i < cells.length; i++) {
            if (i > 0) {
                line.append(SEPARATOR);
            }
            line.append(cell(cells[i]));
        }
        rows.add(line.toString());
        return this;
    }

    public byte[] bytes() {
        byte[] text = String.join(NEWLINE, rows).concat(NEWLINE).getBytes(StandardCharsets.UTF_8);
        byte[] all = new byte[BOM.length + text.length];
        System.arraycopy(BOM, 0, all, 0, BOM.length);
        System.arraycopy(text, 0, all, BOM.length, text.length);
        return all;
    }

    private String cell(Object value) {
        if (value == null) {
            return "";
        }
        if (value instanceof BigDecimal amount) {
            return amount.toPlainString().replace('.', ',');
        }
        if (value instanceof LocalDate date) {
            return date.toString();
        }
        if (value instanceof Number || value instanceof Boolean) {
            return value.toString();
        }
        return quote(escapeFormula(value.toString()));
    }

    /** Formula injection: a cell that could run as a formula is turned into plain text. */
    private String escapeFormula(String text) {
        if (text.isEmpty()) {
            return text;
        }
        char first = text.charAt(0);
        return first == '=' || first == '+' || first == '-' || first == '@' ? "'" + text : text;
    }

    private String quote(String text) {
        if (text.contains(SEPARATOR) || text.contains("\"") || text.contains("\n") || text.contains("\r")) {
            return '"' + text.replace("\"", "\"\"") + '"';
        }
        return text;
    }
}
