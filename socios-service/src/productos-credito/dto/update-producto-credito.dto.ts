import { PartialType } from '@nestjs/mapped-types';
import { CreateProductoCreditoDto } from './create-producto-credito.dto';

export class UpdateProductoCreditoDto extends PartialType(CreateProductoCreditoDto) {}
