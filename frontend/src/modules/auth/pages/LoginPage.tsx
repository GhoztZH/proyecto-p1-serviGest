import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../shared/context/AuthContext.js';
import { Field } from '../../../shared/components/atoms/Field.js';
import { Button } from '../../../shared/components/atoms/Button.js';
import { Aviso } from '../../../shared/components/molecules/Aviso.js';
import { mensajeDeError } from '../../../shared/utils/errores.js';
import { authService } from '../services/auth.service.js';
import { AccesoLayout } from '../components/AccesoLayout.js';
import { tomarAvisoSesion } from '../../../shared/utils/avisoSesion.js';

/** Inicio de sesión para el equipo interno (Administrador, Coordinador, Técnico). */
export const LoginPage: React.FC = () => {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const destino = (location.state as { desde?: string } | null)?.desde ?? '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso] = useState<string | null>(() => tomarAvisoSesion());

  if (isAuthenticated) return <Navigate to={destino} replace />;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const data = await authService.login(email, password);
      login(data.token, data.usuario);
      navigate(destino, { replace: true });
    } catch (err) {
      setError(mensajeDeError(err, 'Credenciales incorrectas o error en el servidor'));
      setCargando(false);
    }
  };

  return (
    <AccesoLayout titulo="Acceso al sistema" subtitulo="Ingresa con tu correo institucional">
      {aviso && !error && <Aviso tono="info" titulo="Tu sesión se cerró">{aviso}</Aviso>}
      {error && <Aviso tono="error" titulo="No pudimos iniciar tu sesión">{error}</Aviso>}

      <form className="pila" onSubmit={enviar}>
        <Field
          label="Correo de acceso"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoFocus
          placeholder="nombre@odin.ec"
        />
        <div className="pila pila--sm">
          <Field
            label="Contraseña"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            placeholder="Tu contraseña"
          />
          <Link to="/recuperar" className="enlace acceso__olvido">
            ¿Olvidaste tu contraseña?
          </Link>
        </div>
        <Button type="submit" size="lg" bloque disabled={cargando}>
          {cargando ? 'Iniciando sesión…' : 'Iniciar sesión'}
        </Button>
      </form>

      <p className="nota acceso__ayuda">¿Problemas para ingresar? Contacta a tu administrador</p>
    </AccesoLayout>
  );
};
