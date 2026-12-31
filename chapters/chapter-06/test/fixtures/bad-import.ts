// 故意复现错误路径：相对路径从本文件所在目录开始计算。
import { demoSnapshot } from "../src/model";
console.log(demoSnapshot.id);
