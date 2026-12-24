package nl.sozpublishing.api.publishing;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** Sending in a manuscript: the fields as JSON, the file as a second part. */
@RestController
@RequestMapping("/api/v1/public")
public class PublicManuscriptController {

    private final ManuscriptService manuscripts;

    public PublicManuscriptController(ManuscriptService manuscripts) {
        this.manuscripts = manuscripts;
    }

    @PostMapping(path = "/manuscripts", consumes = "multipart/form-data")
    public ResponseEntity<Void> send(@Valid @RequestPart("form") ManuscriptForm form,
                                     @RequestPart("file") MultipartFile file,
                                     HttpServletRequest http) {
        manuscripts.receive(form, file, http);
        return ResponseEntity.accepted().build();
    }
}
