import { ApiProperty } from "@nestjs/swagger";
import { IsString } from "class-validator";

export class DraftTaskDto {
  @ApiProperty({ description: "歌词草稿" })
  @IsString()
  lyrics!: string;

  @ApiProperty({
    description: "音频地址",
    example: "https://audio.example.com/demo.mp3",
  })
  @IsString()
  audioUrl!: string;
}
