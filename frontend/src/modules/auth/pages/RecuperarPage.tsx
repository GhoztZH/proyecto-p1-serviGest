import React, { useState } from 'react';
import { KeyRound, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Field } from '../../../shared/components/atoms/Field.js';
import { Button, ButtonLink } from '../../../shared/components/atoms/Button.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { authService } from '../services/auth.service.js';
import { AccesoLayout } from '../components/AccesoLayout.js';

/** Recuperar acceso: solicita el enlace de restablecimiento por correo. */
export const RecuperarPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [cargando, setCargando] = useState(false);
  const [respuesta, setRespuesta] = useState<{ message: string; tokenDesarrollo?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      setRespuesta(await authService.olvidePassword(email));
    } catch (err) {
      setError(mensajeDeError(err, 'Ocurrió un error al procesar la solicitud'));
    } finally {
      setCargando(false);
    }
  };

  return (
    <AccesoLayout
      icono={<KeyRound aria-hidden="true" />}
      titulo="Recupera tu acceso"
      subtitulo="Escribe tu correo de acceso y te enviaremos un enlace para crear una nueva contraseña."
    >
      {error && <Aviso tono="error" titulo="No se pudo enviar el enlace">{error}</Aviso>}

      {respuesta ? (
        <div className="pila">
          <Aviso tono="correcto" titulo="Revisa tu correo">
            {respuesta.message}
          </Aviso>
          {respuesta.tokenDesarrollo && (
            <Aviso tono="info" titulo="Modo desarrollo">
              El correo no se envía en este entorno.{' '}
              <Link className="enlace" to={`/restablecer?token=${encodeURIComponent(respuesta.tokenDesarrollo)}`}>
                Continuar con el restablecimiento
              </Link>
            </Aviso>
          )}
          <ButtonLink to="/login" variant="ghost" size="lg" bloque>
            <ArrowLeft aria-hidden="true" />
            Volver a iniciar sesión
          </ButtonLink>
        </div>
      ) : (
        <form className="pila" onSubmit={enviar}>
          <Field
            label="Correo de acceso"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
            placeholder="nombre@servigest.ec"
            helperText="El enlace vence pronto; úsalo apenas lo recibas."
          />
          <Button type="submit" size="lg" bloque disabled={cargando}>
            {cargando ? 'Enviando…' : 'Enviar enlace'}
          </Button>
          <ButtonLink to="/login" variant="ghost" size="lg" bloque>
            <ArrowLeft aria-hidden="true" />
            Volver a iniciar sesión
          </ButtonLink>
        </form>
      )}
    </AccesoLayout>
  );
};
