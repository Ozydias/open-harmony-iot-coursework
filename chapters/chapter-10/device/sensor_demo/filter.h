#ifndef FILTER_H
#define FILTER_H

#include "hi_types_base.h"

#define FILTER_WINDOW 5

typedef struct {
    float buf[FILTER_WINDOW];
    hi_u8 idx;
    hi_u8 count;
} filter_t;

void Filter_Init(filter_t *f);
float Filter_Add(filter_t *f, float value);

#endif /* FILTER_H */
