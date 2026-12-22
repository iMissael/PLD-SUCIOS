import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { JwtService } from '@nestjs/jwt';
import { PldV1Module } from './pld-v1/pld-v1.module';
import { rutaContratoPld } from './pld-v1/ruta-contrato-pld';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      // Un solo mensaje por campo (p. ej. "rfc es obligatorio" en vez de tres errores).
      stopAtFirstError: true,
    }),
  );
  app.enableCors();
  // La Matriz PLD consulta /acreditados, /empleados y /productos-credito con token de sistema.
  app.use(rutaContratoPld(app.select(PldV1Module).get(JwtService)));

  const port = process.env.PORT ?? 3001;
  await app.listen(port);
  // eslint-disable-next-line no-console
  console.log(`acreditados-service escuchando en http://localhost:${port}`);
}
bootstrap();
