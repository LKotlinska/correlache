import { Module } from '@nestjs/common';
import type { Response } from 'express';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config'
import { ServeStaticModule } from '@nestjs/serve-static';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { UserModule } from './user/user.module.js';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthModule } from './auth/auth.module.js';
import { dbConfig } from './db.config.js';
import { HeadacheModule } from './headaches/headache.module.js'; 
import { WorkoutModule } from './exercise-library/workout.module.js';
import { MedicationModule } from './medications/medication.module.js';
import { ExampleDataModule } from './database/example-user/example-data.module.js';

// ESM has no __dirname
const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Angular bundles carry a content hash in their name (main-VHBI2OOM.js), so a changed bundle gets a new name and
 * browsers can keep each one for good. index.html has no hash and is revalidated, so a deploy still reaches users.
 */
const HASHED_BUNDLE = /-[\w-]{8}\.(?:js|css)$/;

@Module({
  imports: [
    // isGlobal makes ConfigService injectable everywhere without re-importing ConfigModule
    ConfigModule.forRoot({ isGlobal: true}),
    // The async factory runs after ConfigModule is ready, so process.env is populated
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        ...dbConfig(process.env),
        autoLoadEntities: true,
        migrations: [join(__dirname, 'database', 'migrations', '*.js')],
        migrationsRun: true,
        synchronize: false,
        // Logs any query slower than this (ms) with its SQL, to find what slows the API down in production logs
        maxQueryExecutionTime: 300,
      }),
    }),
    // Stateless auth: the JWT cookie (see auth/jwt-cookie.service.ts) needs no session store.
    AuthenticationModule.forRoot({}),
    // Lets Nest server hand out Angular app, so Heroku serves both the website and the API.
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', '..', 'frontend', 'dist', 'frontend', 'browser'),
      exclude: ['/api/{*path}'],
      serveStaticOptions: {
        setHeaders: (res: Response, path: string) => {
          if (HASHED_BUNDLE.test(path)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        },
      },
    }),
    UserModule,
    AuthModule,
    HeadacheModule,
    WorkoutModule,
    MedicationModule,
    // Temporary, for public testing
    ExampleDataModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
