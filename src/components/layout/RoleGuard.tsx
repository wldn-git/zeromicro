import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { getDataSource } from '../../data';
import {
  getDefaultPathForRole,
  useAuthStore,
  type UserRole,
} from '../../stores/useAuthStore';

export interface RoleGuardProps {
  allowedRoles: UserRole[];
  children: ReactNode;
}

/**
 * Menjaga agar rute hanya bisa diakses oleh pengguna yang sudah masuk
 * dengan peran yang sesuai; jika belum masuk arahkan ke landing page /masuk.
 */
export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const { role, authenticated } = useAuthStore();
  const isSheetsMode = getDataSource() === 'sheets';
  const hasToken =
    typeof localStorage !== 'undefined' &&
    Boolean(localStorage.getItem('zeromikro_token'));

  if (!authenticated || (isSheetsMode && !hasToken)) {
    return <Navigate to="/masuk" replace />;
  }

  if (!allowedRoles.includes(role)) {
    return <Navigate to={getDefaultPathForRole(role)} replace />;
  }

  return <>{children}</>;
}
