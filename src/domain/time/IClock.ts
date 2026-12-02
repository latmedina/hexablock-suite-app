/** Injectable clock (milliseconds). Tests use a fake clock and never wait for real time. */
export interface IClock {
  now(): number;
}
