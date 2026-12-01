package com.example.gestionincidenciascentro.DTO;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;


@Data
@NoArgsConstructor
@AllArgsConstructor
public class RolRequest {
    // {"rol":"TECNICO"}
    @NotBlank(message = "El rol es obligatorio")
    private String rol;
}
