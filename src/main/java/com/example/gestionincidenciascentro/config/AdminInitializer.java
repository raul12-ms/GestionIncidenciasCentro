package com.example.gestionincidenciascentro.config;

import com.example.gestionincidenciascentro.entity.Usuario;
import com.example.gestionincidenciascentro.repository.UsuarioRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

// Crea un usuario ADMIN al arrancar la aplicación si todavía no existe.
// Necesario en Render porque la BD PostgreSQL empieza vacía y /auth/register solo crea ROLE_USER.
// Los datos vienen de las variables de entorno ADMIN_EMAIL y ADMIN_PASSWORD (ver application.properties).
@Component  // Spring crea el bean y, al ser CommandLineRunner, ejecuta run() cuando la app ya ha arrancado
public class AdminInitializer implements CommandLineRunner {

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;
    private final String adminEmail;
    private final String adminPassword;

    // Inyección por constructor (atributos private final)
    public AdminInitializer(UsuarioRepository usuarioRepository,
                            PasswordEncoder passwordEncoder,
                            @Value("${app.admin.email}") String adminEmail,
                            @Value("${app.admin.password}") String adminPassword) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
    }

    @Override
    public void run(String... args) {
        // Si no se han definido las variables de entorno, no hacemos nada (p. ej. en local)
        if (adminEmail.isBlank() || adminPassword.isBlank()) {
            return;
        }
        // Query Method: si el admin ya existe (reinicios posteriores), no lo volvemos a crear
        if (usuarioRepository.existsByEmail(adminEmail)) {
            return;
        }

        Usuario admin = Usuario.builder()
                .nombre("Admin")
                .apellidos("Sistema")
                .email(adminEmail)
                .password(passwordEncoder.encode(adminPassword))  // BCrypt, igual que en el registro
                .roles("ROLE_ADMIN")
                .activo(true)
                .build();
        usuarioRepository.save(admin);
        System.out.println(">>> Usuario ADMIN inicial creado: " + adminEmail);
    }
}
