package nl.sozpublishing.api.publishing;

import java.util.List;

/** The phase track of §10, in order. Staff move a project one step forward or back. */
public final class ProjectPhases {

    public static final String INTAKE = "INTAKE";
    public static final String EDITING = "EDITING";
    public static final String DESIGN = "DESIGN";
    public static final String AUTHOR_APPROVAL = "AUTHOR_APPROVAL";
    public static final String PRINTING = "PRINTING";
    public static final String PUBLICATION = "PUBLICATION";

    public static final List<String> ORDER =
            List.of(INTAKE, EDITING, DESIGN, AUTHOR_APPROVAL, PRINTING, PUBLICATION);

    private ProjectPhases() {
    }

    public static boolean isValid(String phase) {
        return ORDER.contains(phase);
    }

    public static int step(String phase) {
        return ORDER.indexOf(phase);
    }

    /** How far a project has come, as a whole number of hundredths, for the phase track. */
    public static int progress(String phase) {
        int step = step(phase);
        return step < 0 ? 0 : Math.round(step * 100f / (ORDER.size() - 1));
    }
}
