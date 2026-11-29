import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { handlesUnauthorized, sessionExpiredInterceptor } from './session-expired.interceptor';
import { signInRequiredQuery } from './sign-in-redirect';

describe('sessionExpiredInterceptor', () => {
  const router = { navigate: vi.fn() };
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    router.navigate.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([sessionExpiredInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  function answer(url: string, status: number, context?: HttpContext) {
    const error = vi.fn();
    http.get(url, { context }).subscribe({ error });
    backend.expectOne(url).flush(null, { status, statusText: 'Error' });
    return error;
  }

  it('sends the user to sign in when the session has expired, and still reports the error', () => {
    const error = answer('/api/headaches', 401);

    expect(router.navigate).toHaveBeenCalledWith(['/'], { queryParams: signInRequiredQuery });
    expect(error).toHaveBeenCalled();
  });

  it('leaves a 401 to a caller that handles it, such as signing in with a wrong password', () => {
    answer('/api/auth/login', 401, handlesUnauthorized());

    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('ignores other errors', () => {
    answer('/api/headaches', 500);

    expect(router.navigate).not.toHaveBeenCalled();
  });
});
