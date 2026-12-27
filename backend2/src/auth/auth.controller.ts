import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { PasskeyService } from './passkey.service';
import { SignUpDto } from './dto/signup.dto';
import { SignInDto } from './dto/signin.dto';
import { PasskeyLoginOptionsDto, PasskeyVerifyDto } from './dto/passkey.dto';
import { JwtAuthGuard, type AuthenticatedUser } from './jwt-auth.guard';
import { CurrentUser } from './current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly passkeyService: PasskeyService,
  ) {}

  @Post('signup')
  signUp(@Body() dto: SignUpDto) {
    return this.authService.signUp(dto);
  }

  @Post('signin')
  signIn(@Body() dto: SignInDto) {
    return this.authService.signIn(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getProfile(user.userId);
  }

  @Post('passkey/register/options')
  @UseGuards(JwtAuthGuard)
  passkeyRegisterOptions(@CurrentUser() user: AuthenticatedUser) {
    return this.passkeyService.createRegistrationOptions(user.userId);
  }

  @Post('passkey/register/verify')
  @UseGuards(JwtAuthGuard)
  passkeyRegisterVerify(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: PasskeyVerifyDto,
  ) {
    return this.passkeyService.verifyRegistration(
      user.userId,
      dto.challengeId,
      dto.response,
    );
  }

  @Post('passkey/login/options')
  passkeyLoginOptions(@Body() dto: PasskeyLoginOptionsDto) {
    return this.passkeyService.createAuthenticationOptions(dto.email);
  }

  @Post('passkey/login/verify')
  passkeyLoginVerify(@Body() dto: PasskeyVerifyDto) {
    return this.passkeyService.verifyAuthentication(
      dto.challengeId,
      dto.response,
    );
  }

  @Get('passkey/credentials')
  @UseGuards(JwtAuthGuard)
  listPasskeys(@CurrentUser() user: AuthenticatedUser) {
    return this.passkeyService.listCredentials(user.userId);
  }

  @Delete('passkey/credentials/:id')
  @UseGuards(JwtAuthGuard)
  deletePasskey(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.passkeyService.deleteCredential(user.userId, id);
  }
}
