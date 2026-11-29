import { HttpContext, HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { signInRequiredQuery } from './sign-in-redirect';

/** Set on requests whose caller handles a 401 itself, such as signing in (a wrong password) or checking the session. */
export const HANDLES_UNAUTHORIZED = new HttpContextToken<boolean>(() => false);

/** Context for a request whose caller handles a 401 itself. */
export const handlesUnauthorized = () => new HttpContext().set(HANDLES_UNAUTHORIZED, true);

/**
 * Sends the user to sign in again when the API answers 401, meaning their session expired or was ended elsewhere.
 * authGuard only checks the session on entering the account, so this covers everything after that.
 */
export const sessionExpiredInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.context.get(HANDLES_UNAUTHORIZED)) return next(req);

  const router = inject(Router);
  return next(req).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401) {
        void router.navigate(['/'], { queryParams: signInRequiredQuery });
      }
      return throwError(() => err);
    }),
  );
};
