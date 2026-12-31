/*
 * filter.c -- 窗口 5 滑动平均
 *
 * 温度、湿度、光照各维护一个 filter_t，互不干扰。
 */

#include "filter.h"

void Filter_Init(filter_t *f)
{
    if (f == NULL) {
        return;
    }
    for (hi_u8 i = 0; i < FILTER_WINDOW; i++) {
        f->buf[i] = 0.0f;
    }
    f->idx = 0;
    f->count = 0;
}

float Filter_Add(filter_t *f, float value)
{
    if (f == NULL) {
        return value;
    }

    f->buf[f->idx] = value;
    f->idx = (hi_u8)((f->idx + 1) % FILTER_WINDOW);
    if (f->count < FILTER_WINDOW) {
        f->count++;
    }

    float sum = 0.0f;
    for (hi_u8 i = 0; i < f->count; i++) {
        sum += f->buf[i];
    }
    return sum / (float)f->count;
}
