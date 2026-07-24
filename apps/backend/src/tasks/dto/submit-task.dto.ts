import { ApiProperty } from "@nestjs/swagger";
import { IsString } from "class-validator";

export class SubmitTaskDto {
  @ApiProperty({ description: "本次提交的完整歌词" })
  @IsString()
  lyrics!: string;

  @ApiProperty({
    description: "HTTPS 音频地址",
    example: "https://audio.example.com/final.mp3",
  })
  @IsString()
  audioUrl!: string;
}
