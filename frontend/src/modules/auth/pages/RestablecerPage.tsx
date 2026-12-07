import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LockKeyhole } from 'lucide-react';
import { Field } from '../../../shared/components/atoms/Field.js';
import { Button, ButtonLink } from '../../../shared/components/atoms/Button.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { authService } from '../services/auth.service.js';
import { AccesoLayout } from '../components/AccesoLayout.js';
import { RequisitosPassword, requisitosPassword } from '../../../shared/components/molecules/RequisitosPassword.js';

/** Restablecer contraseña con el token recibido por correo. */
export const RestablecerPage: React.FC = () => {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';

  const [password, setPassword] = useState('');
  const [repetida, setRepetida] = useState('');
  const [cargando, setCargando] = useState(false);
  const [exito, setExito] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { cumple } = requisitosPassword(password, repetida);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cumple) return;
    setError(null);
    setCargando(true);
    try {
      await authService.restablecerPassword(token, password);
      setExito(true);
    } catch (err) {
      setError(mensajeDeError(err, 'El enlace no es válido o ha expirado'));
    } finally {
      setCargando(false);
    }
  };

  if (exito) {
    return (
      <AccesoLayout icono={<LockKeyhole aria-hidden="true" />} titulo="Contraseña actualizada">
        <Aviso tono="correcto" titulo="Listo">
          Ya puedes ingresar con tu nueva contraseña.
        </Aviso>
        <ButtonLink to="/login" size="lg" bloque>
          Ir a iniciar sesión
        </ButtonLink>
      </AccesoLayout>
    );
  }

  return (
    <AccesoLayout
      icono={<LockKeyhole aria-hidden="true" />}
      titulo="Crea una nueva contraseña"
      subtitulo="La usarás desde ahora para ingresar a ODÍN."
    >
      {!token && (
        <Aviso tono="alerta" titulo="Falta el enlace de restablecimiento">
          Abre el enlace que te enviamos por correo o solicita uno nuevo desde "¿Olvidaste tu contraseña?".
        </Aviso>
      )}
      {error && <Aviso tono="error" titulo="No se pudo cambiar la contraseña">{error}</Aviso>}

      <form className="pila" onSubmit={enviar}>
        <Field
          label="Nueva contraseña"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoFocus
        />
        <Field
          label="Confirmar contraseña"
          type="password"
          autoComplete="new-password"
          value={repetida}
          onChange={(e) => setRepetida(e.target.value)}
          required
        />
        <RequisitosPassword password={password} confirmacion={repetida} />
        <Button type="submit" size="lg" bloque cargando={cargando} disabled={!token || !cumple}>
          {cargando ? 'Guardando…' : 'Guardar contraseña'}
        </Button>
        <ButtonLink to="/recuperar" variant="ghost" size="lg" bloque>
          Solicitar otro enlace
        </ButtonLink>
      </form>
    </AccesoLayout>
  );
};
