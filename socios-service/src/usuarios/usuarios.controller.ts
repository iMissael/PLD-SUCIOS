import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UsuariosService } from './usuarios.service';
import { CreateUsuarioDto } from './dto/create-usuario.dto';
import { UpdateUsuarioDto } from './dto/update-usuario.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { RolUsuario, Usuario } from './entities/usuario.entity';

/** Nunca se devuelve el hash de la contraseña. */
function sinPassword({ passwordHash: _passwordHash, ...usuario }: Usuario) {
  return usuario;
}

@Controller('usuarios')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsuariosController {
  constructor(private readonly usuariosService: UsuariosService) {}

  @Post()
  @Roles(RolUsuario.ADMIN)
  async create(@Body() dto: CreateUsuarioDto) {
    return sinPassword(await this.usuariosService.create(dto));
  }

  @Get()
  @Roles(RolUsuario.ADMIN)
  async findAll() {
    return (await this.usuariosService.findAll()).map(sinPassword);
  }

  @Get(':id')
  @Roles(RolUsuario.ADMIN)
  async findOne(@Param('id') id: string) {
    return sinPassword(await this.usuariosService.findOne(id));
  }

  @Patch(':id')
  @Roles(RolUsuario.ADMIN)
  async update(@Param('id') id: string, @Body() dto: UpdateUsuarioDto) {
    return sinPassword(await this.usuariosService.update(id, dto));
  }

  @Delete(':id')
  @Roles(RolUsuario.ADMIN)
  remove(@Param('id') id: string) {
    return this.usuariosService.remove(id);
  }
}
