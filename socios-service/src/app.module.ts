import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Usuario } from './usuarios/entities/usuario.entity';
import { Acreditado } from './acreditados/entities/acreditado.entity';
import { Empleado } from './empleados/entities/empleado.entity';
import { PersonaRelacionada } from './personas-relacionadas/entities/persona-relacionada.entity';
import { ProductoCredito } from './productos-credito/entities/producto-credito.entity';
import { ProductosCreditoModule } from './productos-credito/productos-credito.module';
import { UsuariosModule } from './usuarios/usuarios.module';
import { AcreditadosModule } from './acreditados/acreditados.module';
import { EmpleadosModule } from './empleados/empleados.module';
import { PersonasRelacionadasModule } from './personas-relacionadas/personas-relacionadas.module';
import { AuthModule } from './auth/auth.module';
import { CajaModule } from './caja/caja.module';
import { ConexionPld } from './conexion-pld/conexion-pld.entity';
import { ConexionPldModule } from './conexion-pld/conexion-pld.module';
import { PldV1Module } from './pld-v1/pld-v1.module';
import { AppController } from './app.controller';
import { MIGRACIONES } from './migrations';

@Module({
  controllers: [AppController],
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST ?? 'localhost',
      port: Number(process.env.DB_PORT ?? 5433),
      username: process.env.DB_USER ?? 'postgres',
      password: process.env.DB_PASSWORD ?? 'postgrespassword',
      database: process.env.DB_NAME ?? 'socios_db',
      entities: [Usuario, Empleado, Acreditado, PersonaRelacionada, ProductoCredito, ConexionPld],
      // Nunca auto-sync (evita migraciones destructivas generadas automáticamente);
      // las migraciones escritas a mano se aplican al arrancar.
      synchronize: false,
      migrations: MIGRACIONES,
      migrationsRun: true,
    }),
    UsuariosModule,
    EmpleadosModule,
    AcreditadosModule,
    PersonasRelacionadasModule,
    AuthModule,
    CajaModule,
    ConexionPldModule,
    ProductosCreditoModule,
    PldV1Module,
  ],
})
export class AppModule {}
