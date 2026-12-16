import { DateVO } from '@fintech/shared';

export type TUserInfo = {
  total: number;
  totalSuccess: number;
  totalFailures: number;
  failedAttempts: number;
  lastAuthenticationAt?: Date;
};

export class UserInfo implements TUserInfo {
  public readonly total: number;
  public readonly totalSuccess: number;
  public readonly totalFailures: number;
  public readonly failedAttempts: number;
  public readonly lastAuthenticationAt?: Date;

  private constructor(props: TUserInfo) {
    this.total = props.total;
    this.totalSuccess = props.totalSuccess;
    this.totalFailures = props.totalFailures;
    this.failedAttempts = props.failedAttempts;
    this.lastAuthenticationAt = props.lastAuthenticationAt;
  }

  public static tryCreate(props: TUserInfo): UserInfo {
    if(props.lastAuthenticationAt) {
      const lastAuthenticationAtResult = DateVO.tryCreate(props.lastAuthenticationAt);
      if (lastAuthenticationAtResult.isFailure) {
        throw new Error(`Invalid last_authentication_at: ${lastAuthenticationAtResult.error}`);
      }
    }
    return new UserInfo(props);
  }

  public static toInterface(userInfo: UserInfo): TUserInfo {
    return {
      total: userInfo.total,
      totalSuccess: userInfo.totalSuccess,
      totalFailures: userInfo.totalFailures,
      failedAttempts: userInfo.failedAttempts,
      lastAuthenticationAt: userInfo.lastAuthenticationAt,
    };
  }
}