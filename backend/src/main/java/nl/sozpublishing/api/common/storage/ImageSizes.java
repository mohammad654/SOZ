package nl.sozpublishing.api.common.storage;

import javax.imageio.ImageIO;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;

/**
 * A picture in a smaller size, made with the tools the runtime already carries (ImageIO, the
 * same ones the look inside is drawn with). A picture is never enlarged: when it is already
 * narrower than the size that is asked for, nothing is made and the original is used.
 */
public final class ImageSizes {

    /** What a list and a thumbnail need. */
    public static final int SMALL_WIDTH = 400;
    /** What a gallery shows before someone opens the picture full size. */
    public static final int MEDIUM_WIDTH = 800;

    private ImageSizes() {
    }

    /**
     * @return the PNG bytes of {@code source} at {@code width}, or empty when the picture is
     *         already that narrow or narrower, or when the bytes are not a picture ImageIO reads
     */
    public static Optional<byte[]> scaled(Path source, int width) {
        try {
            BufferedImage original = ImageIO.read(source.toFile());
            if (original == null || original.getWidth() <= width) {
                return Optional.empty();
            }
            int height = Math.max(1, Math.round(original.getHeight() * (float) width / original.getWidth()));
            BufferedImage smaller = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
            Graphics2D canvas = smaller.createGraphics();
            try {
                canvas.setRenderingHint(RenderingHints.KEY_INTERPOLATION,
                        RenderingHints.VALUE_INTERPOLATION_BILINEAR);
                canvas.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
                canvas.drawImage(original.getScaledInstance(width, height, java.awt.Image.SCALE_SMOOTH),
                        0, 0, null);
            } finally {
                canvas.dispose();
            }
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            if (!ImageIO.write(smaller, "png", bytes)) {
                return Optional.empty();
            }
            return Optional.of(bytes.toByteArray());
        } catch (Exception e) {
            return Optional.empty();
        }
    }

    /** The name a smaller size is stored under, beside the original: {@code cover-400.png}. */
    public static String nameFor(String storageName, int width) {
        int dot = storageName.lastIndexOf('.');
        String stem = dot < 0 ? storageName : storageName.substring(0, dot);
        return stem + "-" + width + ".png";
    }

    /** Writes the bytes beside the original and answers how many there were. */
    public static long writeTo(Path target, byte[] bytes) throws java.io.IOException {
        Files.createDirectories(target.getParent());
        Files.write(target, bytes);
        return bytes.length;
    }
}
