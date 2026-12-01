package com.example.gestionincidenciascentro.DTO;

import com.example.gestionincidenciascentro.entity.Incidencia;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;


@Data
@NoArgsConstructor
@AllArgsConstructor
public class EstadoRequest {
    // {"estado":"EN_PROCESO"}
    // @NotNull y no @NotBlank: @NotBlank solo sirve para textos
    @NotNull(message = "El estado es obligatorio")
    private Incidencia.Estado estado;
}
