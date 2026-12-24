package nl.sozpublishing.api.common.storage;

/** PUBLIC files may be served to anyone; PRIVATE files only through a check in a service. */
public enum FileVisibility {
    PUBLIC,
    PRIVATE
}
