package nl.sozpublishing.api.content;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The forms a visitor can send without an account. */
@RestController
@RequestMapping("/api/v1/public")
public class PublicFormController {

    private final ContactService contact;

    public PublicFormController(ContactService contact) {
        this.contact = contact;
    }

    @PostMapping("/contact")
    public ResponseEntity<Void> contact(@Valid @RequestBody ContactService.Request request,
                                        HttpServletRequest http) {
        contact.receive(request, http);
        return ResponseEntity.accepted().build();
    }
}
